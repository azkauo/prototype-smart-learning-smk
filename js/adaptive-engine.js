/**
 * Smart Learning SMK — Adaptive Engine (Tahap 1: GitHub Pages)
 * Rumus Skor Komposit: 0.60 * L + 0.25 * H + 0.15 * M
 * Identik dengan implementasi PHP Tahap 2 (backend/adaptive-engine.php).
 */

export const ADAPTIVE_WEIGHTS = {
  score: 0.6,
  hint: 0.25,
  material: 0.15,
};

export function computeHintIndependence(totalHints) {
  const count = Math.max(0, Number(totalHints) || 0);
  if (count <= 0) return 100;
  if (count === 1) return 70;
  if (count === 2) return 35;
  return 0;
}

/**
 * Menghitung jumlah hint unik yang dihitung sebagai penalti H pada satu attempt.
 * @param {Array<{questionId:number, level:number, isAutoTriggered:boolean}>} hintEvents
 * @param {boolean} countAutoHintsAsPenalty
 */
export function countEffectiveHints(hintEvents = [], countAutoHintsAsPenalty = true) {
  const uniqueKeys = new Set();
  for (const ev of hintEvents) {
    if (!countAutoHintsAsPenalty && ev.isAutoTriggered) continue;
    uniqueKeys.add(`${ev.questionId}:${ev.level}`);
  }
  return uniqueKeys.size;
}

/**
 * Mengevaluasi jalur belajar berdasarkan aturan prioritas if / else if / else.
 * @param {number[]} lastTwoScores - 1 atau 2 nilai latihan terakhir (0-100)
 * @param {number} totalHintsInAttempt - Akumulasi hint unik pada sesi attempt
 * @param {number} materialPct - Persentase materi selesai (0-100)
 */
export function evaluatePathway(lastTwoScores, totalHintsInAttempt, materialPct) {
  const scores = Array.isArray(lastTwoScores) && lastTwoScores.length > 0
    ? lastTwoScores.slice(-2).map((s) => Math.max(0, Math.min(100, Number(s) || 0)))
    : [0];

  const L =
    scores.length === 1
      ? scores[0]
      : scores.reduce((acc, v) => acc + v, 0) / scores.length;

  const hints = Math.max(0, Math.floor(Number(totalHintsInAttempt) || 0));
  const H = computeHintIndependence(hints);
  const M = Math.max(0, Math.min(100, Number(materialPct) || 0));

  const composite = Number(
    (
      ADAPTIVE_WEIGHTS.score * L +
      ADAPTIVE_WEIGHTS.hint * H +
      ADAPTIVE_WEIGHTS.material * M
    ).toFixed(2)
  );

  let pathway = 'menengah';
  if (L < 60 || composite < 60) {
    pathway = 'dasar';
  } else if (composite >= 80 && L >= 80 && hints <= 1) {
    pathway = 'lanjutan';
  }

  return {
    L: Number(L.toFixed(2)),
    H,
    M: Number(M.toFixed(2)),
    hints,
    composite,
    pathway,
  };
}

export function normalizeEdge(a, b) {
  return [String(a), String(b)].sort().join('--');
}

/**
 * Memvalidasi graf koneksi topologi tak berarah (undirected).
 */
export function validateTopologyEdges(userEdges = [], topologySpec) {
  const validSet = new Set(
    (topologySpec.valid_edges_undirected || []).map(([a, b]) => normalizeEdge(a, b))
  );
  const userSet = new Set(userEdges.map(([a, b]) => normalizeEdge(a, b)));

  const matched = [];
  const extra = [];
  for (const [a, b] of userEdges) {
    const key = normalizeEdge(a, b);
    if (validSet.has(key)) {
      if (!matched.includes(key)) matched.push(key);
    } else {
      if (!extra.includes(key)) extra.push(key);
    }
  }

  const missing = [...validSet].filter((k) => !userSet.has(k));
  const isComplete = missing.length === 0 && extra.length === 0;
  const rules = topologySpec.feedback_rules || {};
  const feedbackMessages = [];

  if (userSet.has(normalizeEdge('pc', 'internet')) || userSet.has(normalizeEdge('utp', 'internet'))) {
    feedbackMessages.push(rules.pc_to_internet || 'Perangkat akhir perlu melewati Switch dan Router sebelum menuju Internet.');
  }
  if (userSet.has(normalizeEdge('pc', 'router')) || userSet.has(normalizeEdge('utp', 'router'))) {
    feedbackMessages.push(rules.missing_switch || 'PC belum bisa berbagi jaringan lokal tanpa perantara Switch.');
  }
  if (userSet.has(normalizeEdge('pc', 'switch'))) {
    feedbackMessages.push(rules.skip_utp || 'Hubungkan PC Client melalui Kabel UTP sebelum ke Switch.');
  }
  if (userSet.has(normalizeEdge('switch', 'internet'))) {
    feedbackMessages.push(rules.skip_router || 'Switch hanya bekerja di dalam LAN. Hubungkan melalui Router (Gateway) terlebih dahulu.');
  }
  if (extra.length > 0 && feedbackMessages.length === 0) {
    feedbackMessages.push(rules.wrong_order || 'Ada sambungan yang belum tepat. Periksa kembali alur PC Client → Kabel UTP → Switch → Router → Internet.');
  }

  const rawScore = validSet.size > 0
    ? Math.max(0, Math.round(((matched.length - extra.length * 0.35) / validSet.size) * 100))
    : 0;

  return {
    isValid: isComplete,
    score: isComplete ? 100 : Math.min(95, rawScore),
    matchedKeys: matched,
    missingKeys: missing,
    extraKeys: extra,
    feedbackMessages,
  };
}

/**
 * Mencocokkan checklist kata kunci jawaban uraian (Evaluasi Hibrida).
 */
export function evaluateEssayKeywords(text = '', citationText = '', checklistConfig = {}) {
  const lower = String(text).toLowerCase();
  const keywords = checklistConfig.keywords || [];
  const minGreen = Number(checklistConfig.min_match_for_green || 4);
  const requireSource = Boolean(checklistConfig.require_source_box);

  const details = keywords.map((kw) => ({
    keyword: kw,
    found: lower.includes(String(kw).toLowerCase()),
  }));
  const matchedCount = details.filter((d) => d.found).length;
  const hasSource = String(citationText).trim().length >= 5;

  const pct = keywords.length > 0 ? Math.round((matchedCount / keywords.length) * 100) : 0;
  return {
    details,
    matchedCount,
    totalKeywords: keywords.length,
    minMatchForGreen: minGreen,
    meetsTarget: matchedCount >= minGreen,
    requireSource,
    hasSource,
    keywordScore: pct,
  };
}

export function getPathwayMeta(pathway) {
  switch (pathway) {
    case 'lanjutan':
      return {
        label: 'Jalur Lanjutan',
        badgeClass: 'badge-success',
        short: 'Lanjutan',
        summary: 'Pemahamanmu sudah sangat kuat dan mandiri! Coba studi kasus lab lanjutan atau bantu teman sebagai Mitra Diskusi Sebaya.',
        nextAction: 'Aktifkan opsi Mitra Sebaya di halaman Progres atau kerjakan Evaluasi Hibrida.',
      };
    case 'menengah':
      return {
        label: 'Jalur Menengah',
        badgeClass: 'badge-primary',
        short: 'Menengah',
        summary: 'Dasar konsepmu sudah baik. Perkuat ketepatan melalui studi kasus terbimbing dan ulangi simulasi topologi tanpa banyak petunjuk.',
        nextAction: 'Lanjutkan latihan tingkat Menengah atau kerjakan Evaluasi Hibrida.',
      };
    default:
      return {
        label: 'Jalur Dasar',
        badgeClass: 'badge-calm',
        short: 'Dasar',
        summary: 'Tidak masalah memulai dari pondasi. Pelajari ringkasan visual/video singkat lalu coba latihan kembali secara bertahap.',
        nextAction: 'Tinjau tab Ilustrasi atau Video + Transkrip pada halaman Materi.',
      };
  }
}
