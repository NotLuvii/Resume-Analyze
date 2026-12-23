"""Finding skills as people write them, and showing where each one was found."""
import pytest

from backend.analyzer import analyze_resume, evidence_for, extract_keywords_pipeline, find_skills, marked


def names(text):
    return [skill for skill, _, _ in find_skills(text)]


@pytest.mark.parametrize("text, expected", [
    ("Dashboards in Power BI.", ["power bi"]),
    ("C++, C# and scikit-learn", ["c++", "c#", "scikit-learn"]),
    ("Next.js or NextJS", ["nextjs", "nextjs"]),
    ("Node.js services", ["node.js"]),
    ("strong problem solving", ["problem-solving"]),
    ("AWS IoT, then AWS", ["aws iot", "aws"]),
    ("REST APIs over JSON", ["rest", "json"]),
    ("JavaScript is not Java", ["javascript", "java"]),
])
def test_skills_with_spaces_and_punctuation_are_found(text, expected):
    assert names(text) == expected


def test_everyday_words_are_not_skills():
    assert names("Go the extra mile, express ideas, rest, and lean on a swift R&D team. Less is more.") == []


def test_the_same_words_written_as_names_are_skills():
    assert names("We use Go, Express, REST and Swift, some in R.") == ["go", "express", "rest", "swift", "r"]


def test_the_posting_comes_back_whole_with_its_skills_marked():
    text = "Python and Power BI.\nPython again 🙂 with SQL"
    parts = marked(text)
    assert "".join(p["text"] for p in parts) == text
    assert [p["skill"] for p in parts if p["skill"]] == ["python", "power bi", "python", "sql"]


def test_evidence_is_the_line_of_the_resume_that_names_the_skill():
    resume = "Luvneet\nBuilt reports in Power BI for clients.\nPython: every day"
    assert evidence_for("power bi", resume) == "Built reports in Power BI for clients."
    assert evidence_for("sql", resume) is None


def test_a_long_line_is_cut_around_the_skill():
    line = "word " * 60 + "Python " + "word " * 60
    quote = evidence_for("python", line)
    assert "Python" in quote and len(quote) < 130 and quote.startswith("…") and quote.endswith("…")


def test_the_analysis_lists_each_skill_with_its_weight_and_evidence():
    result = analyze_resume("Uses Power BI.", extract_keywords_pipeline("Power BI, Power BI, SQL"))
    assert result["skills"] == [
        {"skill": "power bi", "kind": "technical", "times": 2, "weight": pytest.approx(200 / 3), "evidence": "Uses Power BI."},
        {"skill": "sql", "kind": "technical", "times": 1, "weight": pytest.approx(100 / 3), "evidence": None},
    ]
    assert result["relevance_score"] == 66.7
