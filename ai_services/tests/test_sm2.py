"""Tests unitaires SM-2."""
from app.assessment.sm2 import compute_sm2, score_to_quality


class TestScoreToQuality:
    def test_perfect_score(self):
        assert score_to_quality(95) == 5
        assert score_to_quality(100) == 5

    def test_good_score(self):
        assert score_to_quality(80) == 4
        assert score_to_quality(75) == 4

    def test_passing_score(self):
        assert score_to_quality(60) == 3
        assert score_to_quality(70) == 3

    def test_failing_score(self):
        assert score_to_quality(45) == 2
        assert score_to_quality(25) == 1
        assert score_to_quality(10) == 0


class TestComputeSM2:
    def test_first_correct_answer(self):
        """Première répétition correcte → interval = 1, repetitions = 1."""
        state = compute_sm2(quality=5, ease_factor=2.5, interval=1, repetitions=0)
        assert state.repetitions == 1
        assert state.interval == 1
        assert state.ease_factor >= 2.5  # quality 5 augmente EF

    def test_second_correct_answer(self):
        """Deuxième répétition correcte → interval = 6."""
        state = compute_sm2(quality=4, ease_factor=2.5, interval=1, repetitions=1)
        assert state.repetitions == 2
        assert state.interval == 6

    def test_third_correct_answer(self):
        """Troisième répétition → interval = previous * EF (arrondi sup)."""
        state = compute_sm2(quality=4, ease_factor=2.5, interval=6, repetitions=2)
        assert state.repetitions == 3
        assert state.interval == 15  # ceil(6 * 2.5)

    def test_failed_answer_resets(self):
        """quality < 3 reset repetitions à 0 et interval à 1."""
        state = compute_sm2(quality=2, ease_factor=2.5, interval=15, repetitions=3)
        assert state.repetitions == 0
        assert state.interval == 1

    def test_ease_factor_floor(self):
        """EF ne descend jamais sous 1.3 même avec des quality bas répétés."""
        ef = 2.5
        for _ in range(20):
            state = compute_sm2(quality=0, ease_factor=ef, interval=1, repetitions=0)
            ef = state.ease_factor
        assert ef >= 1.3

    def test_next_review_date_format(self):
        """next_review_date est une chaîne ISO 8601 valide."""
        state = compute_sm2(quality=5, ease_factor=2.5, interval=1, repetitions=0)
        # ISO 8601 contient un T entre date et heure
        assert 'T' in state.next_review_date
        assert state.next_review_date.endswith('+00:00') or 'Z' in state.next_review_date
