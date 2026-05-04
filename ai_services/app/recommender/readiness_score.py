"""Calcul déterministe du score de readiness — fonction pure, aucune dépendance externe.

Isolé du module `readiness` (qui importe le LLM client) pour rester testable
unitairement sans avoir besoin d'OpenAI/Pydantic dans l'environnement de test.
"""
from __future__ import annotations

from typing import Any


def compute_readiness_score(
    *,
    module_stats: list[dict[str, Any]],
    overall_theta: float = 0.0,
) -> tuple[int, str]:
    """
    Score déterministe 0-100 + statut.

    Logique :
      - Score module = best_score si complété, sinon best_score * 0.7 si in_progress, sinon 0
      - Pondération uniforme sur tous les modules du cours
      - Bonus jusqu'à +5 si theta global > 1.0 (apprenant fort)
      - Malus jusqu'à -5 si theta < -1.0
      - Tous les modules complétés au-dessus de leur passing_score → 100 + statut "validated"
    """
    if not module_stats:
        return 0, "not_ready"

    total = 0.0
    n = len(module_stats)
    all_passed = True
    for m in module_stats:
        best = m.get("best_score")
        passing = m.get("passing_score", 70)
        status = m.get("status", "available")
        if status == "completed" and best is not None and best >= passing:
            module_score = float(best)
        else:
            all_passed = False
            if best is not None:
                if status == "in_progress":
                    module_score = max(0.0, best * 0.7)
                else:
                    module_score = max(0.0, best * 0.5)
            else:
                module_score = 0.0
        total += module_score

    raw = total / n
    bonus = 0
    if overall_theta > 1.0:
        bonus = min(5, int((overall_theta - 1.0) * 5))
    elif overall_theta < -1.0:
        bonus = max(-5, int((overall_theta + 1.0) * 5))

    score = int(max(0, min(100, round(raw + bonus))))

    if all_passed and n > 0:
        return 100, "validated"
    if score >= 80:
        status_label = "ready"
    elif score >= 50:
        status_label = "almost_ready"
    else:
        status_label = "not_ready"
    return score, status_label
