"""Algorithme SM-2 (SuperMemo 2) pour la révision espacée.

Implémentation fidèle au papier original de Piotr Wozniak (1987).
100% déterministe — zéro coût API, zéro IA.

Input  : quality (0-5), état précédent (easeFactor, interval, repetitions)
Output : nouvel état + nextReviewDate

Échelle quality :
  5 = parfait
  4 = correct après hésitation
  3 = correct avec difficulté
  2 = incorrect, mais on connaissait la réponse
  1 = incorrect, réponse vaguement rappelée
  0 = blackout total

Mapping quiz score (0-100) → quality (0-5) :
  score >= 90 → 5
  score >= 75 → 4
  score >= 60 → 3
  score >= 40 → 2
  score >= 20 → 1
  score < 20  → 0
"""
from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from dataclasses import dataclass


@dataclass
class SM2State:
    ease_factor: float  # >= 1.3
    interval: int  # jours
    repetitions: int
    next_review_date: str  # ISO 8601


def score_to_quality(score_100: int) -> int:
    """Convertit un score de quiz (0-100) en qualité SM-2 (0-5)."""
    if score_100 >= 90:
        return 5
    if score_100 >= 75:
        return 4
    if score_100 >= 60:
        return 3
    if score_100 >= 40:
        return 2
    if score_100 >= 20:
        return 1
    return 0


def compute_sm2(
    quality: int,
    ease_factor: float = 2.5,
    interval: int = 1,
    repetitions: int = 0,
) -> SM2State:
    """
    Calcule le prochain état SM-2.

    Si quality >= 3 (réponse correcte) :
      - repetitions += 1
      - interval calculé selon la formule SM-2
      - ease_factor ajusté

    Si quality < 3 (échec) :
      - repetitions reset à 0
      - interval reset à 1 jour
      - ease_factor ajusté (peut descendre jusqu'à 1.3)
    """
    # Ajustement du facteur de facilité (formule SM-2)
    new_ef = ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    new_ef = max(1.3, new_ef)

    if quality >= 3:
        new_reps = repetitions + 1
        if new_reps == 1:
            new_interval = 1
        elif new_reps == 2:
            new_interval = 6
        else:
            new_interval = math.ceil(interval * new_ef)
    else:
        new_reps = 0
        new_interval = 1

    next_date = datetime.now(timezone.utc) + timedelta(days=new_interval)

    return SM2State(
        ease_factor=round(new_ef, 2),
        interval=new_interval,
        repetitions=new_reps,
        next_review_date=next_date.isoformat(),
    )
