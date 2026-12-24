<?php
/**
 * Smart Learning SMK — Adaptive Engine (Tahap 2: Backend PHP 8.2+)
 * Gunakan bersama skema MySQL di database/schema.sql.
 */

function computeHintIndependence(int $totalHints): float {
    if ($totalHints <= 0) return 100.0;
    if ($totalHints === 1) return 70.0;
    if ($totalHints === 2) return 35.0;
    return 0.0;
}

function evaluatePathway(
    array $lastTwoScores,
    int $totalHintsInAttempt,
    float $materialPct
): array {
    $L = count($lastTwoScores) === 1
        ? (float) $lastTwoScores[0]
        : array_sum($lastTwoScores) / 2.0;

    $H = computeHintIndependence($totalHintsInAttempt);
    $M = max(0.0, min(100.0, $materialPct));

    $composite = round((0.60 * $L) + (0.25 * $H) + (0.15 * $M), 2);

    if ($L < 60.0 || $composite < 60.0) {
        $pathway = 'dasar';
    } elseif ($composite >= 80.0 && $L >= 80.0 && $totalHintsInAttempt <= 1) {
        $pathway = 'lanjutan';
    } else {
        $pathway = 'menengah';
    }

    return [
        'L' => round($L, 2),
        'H' => $H,
        'M' => round($M, 2),
        'composite' => $composite,
        'pathway' => $pathway,
    ];
}
