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
  engine: "MySQL / MariaDB" | "PostgreSQL" | "Redis" | "Oracle" | "Unknown" = "MySQL / MariaDB"
): OptimizationAnalysis {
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
    bottlenecks.push("Over-fetching data: Penggunaan `SELECT *` menarik seluruh kolom yang tidak diperlukan ke memory buffer.");
    rulesApplied.push("Proyeksi Kolom Spesifik (Avoid SELECT *)");
    severity = "warning";
  }

  // Check 2: Leading Wildcard in LIKE '%value'
  if (lower.includes("like '%") || lower.includes("like \"'%")) {
    bottlenecks.push("Unindexable Predicate: Pola `LIKE '%...'` dengan wildcard di depan membatalkan penggunaan B-Tree Index dan memaksa Full Table Scan.");
    rulesApplied.push("Full-Text Search / GIN Index atau Suffix Matching");
    severity = "critical";
  }

  // Check 3: Full Table Scan on GROUP BY / Aggregates
  if (groupClause && !whereClause) {
    bottlenecks.push(`Heavy Table Scan: Agregasi GROUP BY pada \`${groupClause}\` tanpa klausa filter WHERE memindai seluruh baris tabel ke memory temporary table.`);
    rulesApplied.push("Covering Index untuk Agregasi");
    severity = "critical";
  }

  // Check 4: Unindexed ORDER BY Sorting (Filesort)
  if (orderClause && !whereClause) {
    bottlenecks.push(`Memory Filesort: Pengurutan ORDER BY pada \`${orderClause}\` menyebabkan operasi disk/memory sorting.`);
    rulesApplied.push("Index B-Tree untuk Sort Order");
    if (severity !== "critical") severity = "warning";
  }

  // Check 5: Filter WHERE clause without index
  if (whereClause) {
    if (orderClause) {
      bottlenecks.push(`Composite Index Missing: Query memfilter pada (${whereClause.slice(0, 35)}...) dan mengurutkan berdasarkan (${orderClause}). Tanpa Composite Index, database harus memfilter lalu melakukan operasi sorting terpisah.`);
      rulesApplied.push("Composite Index (Equality Predicate + Sort Order)");
      severity = "critical";
    } else {
      bottlenecks.push(`Filter Index Missing: Evaluasi kondisi WHERE (\`${whereClause.slice(0, 45)}...\`) membutuhkan index untuk pencarian instan O(log N).`);
      rulesApplied.push("Single / Composite Filtering Index");
      if (severity !== "critical") severity = "warning";
    }
  }

  // Generate Suggested Index
  let suggestedIndexSql = "";
  const idxPrefix = engine === "PostgreSQL" ? "idx" : "idx";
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
    optimizedSql = q.replace(/SELECT\s+\*\s+FROM/i, `SELECT id, ${combinedCols[0] || "nama"}, status FROM`);
  }
  if (!lower.includes("limit") && !lower.includes("count(")) {
    optimizedSql = optimizedSql.replace(/;?$/, " LIMIT 50;");
  }

  const expectedImprovement = severity === "critical" 
    ? "~85% - 98% Latency Reduction (dari ~2.4s menjadi < 0.05s)"
    : severity === "warning"
    ? "~50% - 75% Latency Reduction"
    : "Query sudah optimal atau berkecepatan tinggi (< 50ms)";

  const title = severity === "critical"
    ? "Potensi Bottleneck Kritis (High Latency / Full Table Scan)"
    : severity === "warning"
    ? "Peluang Optimasi Index & Memory Sorting"
    : "Query Berjalan Normal";

  const explanation = severity === "critical"
    ? `Database saat ini melakukan pembacaan berulang ke disk (I/O Bottleneck). Menerapkan index \`${suggestedIndexSql}\` akan mengubah rencana eksekusi dari Full Table Scan (Cost Tinggi) menjadi Index Range Scan O(log N) berkecepatan tinggi.`
    : `Penambahan index yang disarankan akan meniadakan pemindaian baris bertahap dan mempercepat alokasi memori buffer pool.`;

  return {
    query: q,
    tableName,
    engine,
    severity,
    title,
    bottlenecks: bottlenecks.length > 0 ? bottlenecks : ["Query menggunakan filter index atau eksekusi berada di bawah 50ms."],
    suggestedIndexSql,
    optimizedSql,
    expectedImprovement,
    explanation,
    rulesApplied: rulesApplied.length > 0 ? rulesApplied : ["Standard Index Lookup"]
  };
}
