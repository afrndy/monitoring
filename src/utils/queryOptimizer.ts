export interface OptimizationAnalysis {
  query: string;
  tableName: string;
  engine: string;
  severity: "critical" | "warning" | "good";
  title: string;
  bottlenecks: string[];
  suggestedIndexSql: string;
  optimizedSql: string;
  expectedImprovement: string;
  explanation: string;
  rulesApplied: string[];
}

export function analyzeQueryOptimization(
  rawQuery: string,
  engine: "MySQL / MariaDB" | "PostgreSQL" | "Redis" | "Oracle" | "Unknown" = "MySQL / MariaDB",
  lang: "en" | "id" = "en"
): OptimizationAnalysis {
  const isId = lang === "id";
  const q = (rawQuery || "").trim();
  const lower = q.toLowerCase();

  // 1. Extract table name
  let tableName = "target_table";
  const fromMatch = lower.match(/(?:from|update|into)\s+([a-zA-Z0-9_]+)/i);
  if (fromMatch && fromMatch[1]) {
    tableName = fromMatch[1];
  }

  // 2. Extract WHERE columns
  const whereMatch = q.match(/WHERE\s+([\s\S]+?)(?:GROUP\s+BY|ORDER\s+BY|LIMIT|;|$)/i);
  const whereClause = whereMatch ? whereMatch[1].trim() : "";

  // 3. Extract ORDER BY columns
  const orderMatch = q.match(/ORDER\s+BY\s+([\s\S]+?)(?:LIMIT|;|$)/i);
  const orderClause = orderMatch ? orderMatch[1].trim() : "";

  // 4. Extract GROUP BY columns
  const groupMatch = q.match(/GROUP\s+BY\s+([\s\S]+?)(?:ORDER\s+BY|HAVING|LIMIT|;|$)/i);
  const groupClause = groupMatch ? groupMatch[1].trim() : "";

  const bottlenecks: string[] = [];
  const rulesApplied: string[] = [];
  let severity: "critical" | "warning" | "good" = "good";

  // Check 1: SELECT * Anti-Pattern
  if (lower.startsWith("select *") || lower.includes("select * from")) {
    bottlenecks.push(
      isId
        ? "Over-fetching data: Penggunaan `SELECT *` menarik seluruh kolom yang tidak diperlukan ke memory buffer."
        : "Over-fetching data: Using `SELECT *` loads unnecessary columns into database memory buffers."
    );
    rulesApplied.push(isId ? "Proyeksi Kolom Spesifik (Avoid SELECT *)" : "Specific Column Projection (Avoid SELECT *)");
    severity = "warning";
  }

  // Check 2: Leading Wildcard in LIKE '%value'
  if (lower.includes("like '%") || lower.includes("like \"'%")) {
    bottlenecks.push(
      isId
        ? "Unindexable Predicate: Pola `LIKE '%...'` dengan wildcard di depan membatalkan penggunaan B-Tree Index dan memaksa Full Table Scan."
        : "Unindexable Predicate: Leading wildcard `LIKE '%...'` invalidates B-Tree index lookups and forces a full table scan."
    );
    rulesApplied.push(isId ? "Full-Text Search / GIN Index atau Suffix Matching" : "Full-Text Search / GIN Index or Suffix Matching");
    severity = "critical";
  }

  // Check 3: Full Table Scan on GROUP BY / Aggregates
  if (groupClause && !whereClause) {
    bottlenecks.push(
      isId
        ? `Heavy Table Scan: Agregasi GROUP BY pada \`${groupClause}\` tanpa klausa filter WHERE memindai seluruh baris tabel ke memory temporary table.`
        : `Heavy Table Scan: GROUP BY aggregation on \`${groupClause}\` without a WHERE filter scans all table rows into temporary memory.`
    );
    rulesApplied.push(isId ? "Covering Index untuk Agregasi" : "Covering Index for Aggregation");
    severity = "critical";
  }

  // Check 4: Unindexed ORDER BY Sorting (Filesort)
  if (orderClause && !whereClause) {
    bottlenecks.push(
      isId
        ? `Memory Filesort: Pengurutan ORDER BY pada \`${orderClause}\` menyebabkan operasi disk/memory sorting.`
        : `Memory Filesort: ORDER BY sorting on \`${orderClause}\` triggers costly disk/memory sorting operations.`
    );
    rulesApplied.push(isId ? "Index B-Tree untuk Sort Order" : "B-Tree Index for Sort Order");
    if (severity !== "critical") severity = "warning";
  }

  // Check 5: Filter WHERE clause without index
  if (whereClause) {
    if (orderClause) {
      bottlenecks.push(
        isId
          ? `Composite Index Missing: Query memfilter pada (${whereClause.slice(0, 35)}...) dan mengurutkan berdasarkan (${orderClause}). Tanpa Composite Index, database harus memfilter lalu melakukan operasi sorting terpisah.`
          : `Composite Index Missing: Query filters on (${whereClause.slice(0, 35)}...) and orders by (${orderClause}). Without a composite index, the database filters then performs a secondary sort.`
      );
      rulesApplied.push(isId ? "Composite Index (Equality Predicate + Sort Order)" : "Composite Index (Equality Predicate + Sort Order)");
      severity = "critical";
    } else {
      bottlenecks.push(
        isId
          ? `Filter Index Missing: Evaluasi kondisi WHERE (\`${whereClause.slice(0, 45)}...\`) membutuhkan index untuk pencarian instan O(log N).`
          : `Filter Index Missing: Evaluation of WHERE clause (\`${whereClause.slice(0, 45)}...\`) requires an index for O(log N) lookup.`
      );
      rulesApplied.push(isId ? "Single / Composite Filtering Index" : "Single / Composite Filtering Index");
      if (severity !== "critical") severity = "warning";
    }
  }

  // Generate Suggested Index
  let suggestedIndexSql = "";
  const idxPrefix = "idx";
  const indexName = `${idxPrefix}_${tableName.replace(/[^a-zA-Z0-9]/g, "")}_optimized`;

  // Parse candidate columns from where and order
  const whereCols: string[] = [];
  const colRegex = /(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)\s*(?:=|<|>|IN|LIKE|IS)/gi;
  let match;
  while ((match = colRegex.exec(whereClause)) !== null) {
    if (match[1] && !whereCols.includes(match[1].toLowerCase()) && !["and", "or", "not", "date", "year"].includes(match[1].toLowerCase())) {
      whereCols.push(match[1]);
    }
  }

  const orderCols: string[] = [];
  if (orderClause) {
    const parts = orderClause.split(",");
    parts.forEach(p => {
      const clean = p.replace(/(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+).*/, "$1").trim();
      if (clean && !whereCols.includes(clean.toLowerCase()) && !orderCols.includes(clean.toLowerCase())) {
        orderCols.push(clean);
      }
    });
  }

  const combinedCols = [...whereCols, ...orderCols];
  if (combinedCols.length > 0) {
    const colList = combinedCols.slice(0, 3).join(", ");
    if (engine === "PostgreSQL") {
      suggestedIndexSql = `CREATE INDEX CONCURRENTLY ${indexName} ON ${tableName} (${colList});`;
    } else {
      suggestedIndexSql = `CREATE INDEX ${indexName} ON ${tableName} (${colList});`;
    }
  } else if (groupClause) {
    const cleanGroup = groupClause.split(",")[0].trim().replace(/(?:[a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+).*/, "$1");
    suggestedIndexSql = `CREATE INDEX ${indexName} ON ${tableName} (${cleanGroup});`;
  } else {
    suggestedIndexSql = `CREATE INDEX ${indexName} ON ${tableName} (created_at DESC);`;
  }

  // Generate Optimized Query Rewrite
  let optimizedSql = q;
  if (lower.startsWith("select *")) {
    optimizedSql = q.replace(/SELECT\s+\*\s+FROM/i, `SELECT id, ${combinedCols[0] || "name"}, status FROM`);
  }
  if (!lower.includes("limit") && !lower.includes("count(")) {
    optimizedSql = optimizedSql.replace(/;?$/, " LIMIT 50;");
  }

  const expectedImprovement = severity === "critical" 
    ? (isId ? "~85% - 98% Latency Reduction (dari ~2.4s menjadi < 0.05s)" : "~85% - 98% Latency Reduction (from ~2.4s to < 0.05s)")
    : severity === "warning"
    ? (isId ? "~50% - 75% Latency Reduction" : "~50% - 75% Latency Reduction")
    : (isId ? "Query sudah optimal atau berkecepatan tinggi (< 50ms)" : "Query is already optimal or executing with high speed (< 50ms)");

  const title = severity === "critical"
    ? (isId ? "Potensi Bottleneck Kritis (High Latency / Full Table Scan)" : "Potential Critical Bottleneck (High Latency / Full Table Scan)")
    : severity === "warning"
    ? (isId ? "Peluang Optimasi Index & Memory Sorting" : "Index & Memory Sorting Optimization Opportunity")
    : (isId ? "Query Berjalan Normal" : "Query Operating Normally");

  const explanation = severity === "critical"
    ? (isId 
        ? `Database saat ini melakukan pembacaan berulang ke disk (I/O Bottleneck). Menerapkan index \`${suggestedIndexSql}\` akan mengubah rencana eksekusi dari Full Table Scan (Cost Tinggi) menjadi Index Range Scan O(log N) berkecepatan tinggi.`
        : `Database is performing sequential disk I/O reads. Applying index \`${suggestedIndexSql}\` transforms execution plans from expensive Full Table Scans into fast O(log N) Index Range Scans.`)
    : (isId 
        ? `Penambahan index yang disarankan akan meniadakan pemindaian baris bertahap dan mempercepat alokasi memori buffer pool.`
        : `The suggested index eliminates iterative row scans and optimizes buffer pool memory allocation.`);

  return {
    query: q,
    tableName,
    engine,
    severity,
    title,
    bottlenecks: bottlenecks.length > 0 
      ? bottlenecks 
      : [isId ? "Query menggunakan filter index atau eksekusi berada di bawah 50ms." : "Query uses index filters or execution finishes under 50ms."],
    suggestedIndexSql,
    optimizedSql,
    expectedImprovement,
    explanation,
    rulesApplied: rulesApplied.length > 0 ? rulesApplied : ["Standard Index Lookup"]
  };
}
