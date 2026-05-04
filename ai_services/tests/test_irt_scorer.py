"""Tests unitaires IRT (Rasch 1PL)."""
from app.assessment import irt_scorer


class TestProbabilityCorrect:
    def test_equal_levels(self):
        """theta = b → P = 0.5."""
        assert abs(irt_scorer.probability_correct(0.0, 0.0) - 0.5) < 1e-9

    def test_high_theta_low_b(self):
        """Apprenant fort sur question facile → P > 0.5."""
        p = irt_scorer.probability_correct(2.0, -2.0)
        assert p > 0.95

    def test_low_theta_high_b(self):
        """Apprenant faible sur question dure → P < 0.5."""
        p = irt_scorer.probability_correct(-2.0, 2.0)
        assert p < 0.05


class TestUpdateTheta:
    def test_correct_answer_increases_theta(self):
        new = irt_scorer.update_theta(theta=0.0, b=0.0, is_correct=True)
        assert new > 0.0

    def test_wrong_answer_decreases_theta(self):
        new = irt_scorer.update_theta(theta=0.0, b=0.0, is_correct=False)
        assert new < 0.0

    def test_clamped_high(self):
        new = irt_scorer.update_theta(theta=4.5, b=0.0, is_correct=True)
        assert new <= 4.0

    def test_clamped_low(self):
        new = irt_scorer.update_theta(theta=-4.5, b=0.0, is_correct=False)
        assert new >= -4.0

    def test_unexpected_outcome_bigger_update(self):
        """Bonne réponse à une question difficile → boost plus important."""
        boost_easy = irt_scorer.update_theta(theta=2.0, b=-2.0, is_correct=True) - 2.0
        boost_hard = irt_scorer.update_theta(theta=-2.0, b=2.0, is_correct=True) - (-2.0)
        assert boost_hard > boost_easy


class TestSelectNextQuestion:
    def test_empty_returns_none(self):
        assert irt_scorer.select_next_question(0.0, []) is None

    def test_picks_closest_difficulty(self):
        candidates = [
            {"_id": "easy", "difficulty": 0.1},
            {"_id": "medium", "difficulty": 0.5},
            {"_id": "hard", "difficulty": 0.9},
        ]
        # theta = 0 → maps to logit(0.5) → picks medium
        chosen = irt_scorer.select_next_question(0.0, candidates)
        assert chosen["_id"] == "medium"

    def test_picks_hard_when_theta_high(self):
        candidates = [
            {"_id": "easy", "difficulty": 0.1},
            {"_id": "hard", "difficulty": 0.9},
        ]
        chosen = irt_scorer.select_next_question(2.5, candidates)
        assert chosen["_id"] == "hard"


class TestFinalScore:
    def test_neutral_theta_gives_50(self):
        assert irt_scorer.compute_final_score_from_theta(0.0) == 50

    def test_strong_theta_high_score(self):
        assert irt_scorer.compute_final_score_from_theta(3.0) > 90

    def test_weak_theta_low_score(self):
        assert irt_scorer.compute_final_score_from_theta(-3.0) < 10
