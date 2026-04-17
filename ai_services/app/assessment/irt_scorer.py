"""Algorithme IRT simplifié (Item Response Theory — modèle Rasch 1PL).

Pourquoi pas pyirt complet ?
  - pyirt nécessite un gros jeu de données pour calibrer. En PFE les quiz
    sont frais (peu de réponses). On implémente Rasch directement : c'est
    déterministe, pas d'IA, zéro coût API, et suffisant pour l'adaptativité.

Modèle Rasch :
  P(correct | theta, b) = 1 / (1 + exp(-(theta - b)))

  - theta = niveau de l'apprenant (estimé après chaque réponse)
  - b = difficulté de la question (0-1 mappé à l'échelle logit)

Mise à jour de theta (Maximum Likelihood Estimation simplifiée) :
  Après chaque réponse, on ajuste theta avec un pas d'apprentissage.
  Plus rapide et plus stable qu'un MLE complet pour des sessions courtes (5-15 questions).

Sélection de la prochaine question :
  Choisir la question non encore posée dont b est le plus proche de theta courant.
  → Maximise l'information de Fisher (principe CAT standard).
"""
from __future__ import annotations

import math
import logging
from typing import Any

logger = logging.getLogger(__name__)


def _b_from_difficulty(difficulty_01: float) -> float:
    """Convertit difficulty [0,1] en échelle logit [-3, +3]."""
    d = max(0.01, min(0.99, difficulty_01))
    return math.log(d / (1 - d))  # logit


def _difficulty_from_b(b: float) -> float:
    """Inverse : logit → [0,1]."""
    return 1.0 / (1.0 + math.exp(-b))


def probability_correct(theta: float, b: float) -> float:
    """Probabilité de réponse correcte selon Rasch."""
    return 1.0 / (1.0 + math.exp(-(theta - b)))


def update_theta(
    theta: float,
    b: float,
    is_correct: bool,
    learning_rate: float = 0.4,
) -> float:
    """
    Mise à jour en ligne de theta après une réponse.

    Si correct et question difficile → gros boost
    Si incorrect et question facile → grosse pénalité
    """
    p = probability_correct(theta, b)
    residual = (1.0 if is_correct else 0.0) - p
    new_theta = theta + learning_rate * residual
    # Clamper pour éviter les valeurs extrêmes
    return max(-4.0, min(4.0, new_theta))


def select_next_question(
    theta: float,
    available_questions: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """
    Sélectionne la question dont la difficulté est la plus proche de theta.
    C'est le critère d'information maximale en Rasch/1PL.

    available_questions = [{_id, difficulty, ...}]
    Retourne la question choisie (dict) ou None si la liste est vide.
    """
    if not available_questions:
        return None

    best = None
    best_dist = float("inf")

    for q in available_questions:
        b = _b_from_difficulty(q.get("difficulty", 0.5))
        dist = abs(theta - b)
        if dist < best_dist:
            best_dist = dist
            best = q

    return best


def compute_final_score_from_theta(theta: float) -> int:
    """
    Convertit theta en score 0-100 pour l'affichage.
    Mapping : theta -3 → ~5%, theta 0 → 50%, theta +3 → ~95%
    """
    raw = _difficulty_from_b(theta)
    return max(0, min(100, round(raw * 100)))


def irt_session_summary(
    theta_history: list[float],
    answers: list[dict],
) -> dict:
    """
    Résumé IRT d'une session : theta final, SE, score estimé.
    """
    final_theta = theta_history[-1] if theta_history else 0.0
    n = len(answers)

    # Standard Error approximation (inverse de l'information de Fisher)
    if n > 0:
        info_sum = sum(
            probability_correct(theta_history[min(i, len(theta_history) - 1)],
                               _b_from_difficulty(a.get("difficulty", 0.5)))
            * (1 - probability_correct(
                theta_history[min(i, len(theta_history) - 1)],
                _b_from_difficulty(a.get("difficulty", 0.5)),
            ))
            for i, a in enumerate(answers)
        )
        se = 1.0 / math.sqrt(max(info_sum, 0.01))
    else:
        se = 999.0

    return {
        "theta": round(final_theta, 3),
        "se": round(se, 3),
        "estimated_score": compute_final_score_from_theta(final_theta),
        "questions_answered": n,
    }
