"""Tests for loading and checking the question bank."""

lazy import re
lazy from pathlib import Path

lazy import pytest

lazy from questions import (
    Question,
    QuestionError,
    Text,
    bank_problems,
    label_problems,
    load,
    option_problems,
    parse,
)

GOOD_DE = {"q": "Was gilt?", "o": ["Eins", "Zwei", "Drei"], "why": "Darum."}
GOOD = {
    "id": "G901",
    "topic": "vorfahrt",
    "points": 5,
    "law": "§ 8 StVO",
    "correct": [0, 2],
    "de": GOOD_DE,
    "en": {"q": "What applies?", "o": ["One", "Two", "Three"], "why": "Because."},
}


def question(**changes: object) -> Question:
    return parse({**GOOD, **changes})


def test_parse_reads_a_question() -> None:
    parsed = question(sign="z205")
    assert parsed.correct == [0, 2]
    assert parsed.de == Text(q="Was gilt?", o=["Eins", "Zwei", "Drei"], why="Darum.")
    assert parsed.sign == "z205"
    assert parsed.keep_order is False
    assert label_problems(parsed, "G") == []
    assert option_problems(parsed) == []


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        pytest.param({"colour": "red"}, "colour", id="unknown key"),
        pytest.param({"section": "G"}, "section", id="section is not a key"),
        pytest.param({"id": "G1"}, "id", id="id shape"),
        pytest.param({"id": "G901\n"}, "id", id="id with newline"),
        pytest.param({"id": "GB901"}, "id", id="id letters"),
        pytest.param({"points": "5"}, "points", id="points as text"),
        pytest.param({"points": True}, "points", id="points as boolean"),
        pytest.param({"points": 1}, "points", id="too few points"),
        pytest.param({"points": 6}, "points", id="too many points"),
        pytest.param({"keep_order": "yes"}, "keep_order", id="keep_order as text"),
        pytest.param({"correct": [True]}, "correct.0", id="boolean index"),
        pytest.param({"correct": [-1]}, "correct.0", id="negative index"),
        pytest.param({"correct": "0"}, "correct", id="correct as text"),
        pytest.param({"de": "Was gilt?"}, "de", id="language as text"),
        pytest.param({"de": {**GOOD_DE, "o": "Eins"}}, "de.o", id="options as text"),
        pytest.param({"de": {**GOOD_DE, "o": ["Eins"]}}, "de.o", id="one option"),
        pytest.param({"de": {**GOOD_DE, "o": [*"ABCDE"]}}, "de.o", id="five options"),
        pytest.param({"de": {**GOOD_DE, "o": ["Eins", ""]}}, "de.o.1", id="empty option"),
        pytest.param({"de": {**GOOD_DE, "q": " Was gilt?"}}, "de.q", id="padded"),
        pytest.param({"de": {**GOOD_DE, "why": "Darum.\n"}}, "de.why", id="trailing newline"),
        pytest.param({"de": {**GOOD_DE, "why": "Darum.\x1f"}}, "de.why", id="control character"),
        pytest.param({"law": ""}, "law", id="empty law"),
        pytest.param({"law": "§ 1 BGB"}, "law", id="unknown law"),
    ],
)
def test_parse_rejects_malformed_entries(changes: dict[str, object], field: str) -> None:
    with pytest.raises(QuestionError, match=rf"^G\w+\s?: {re.escape(field)}: [^\n]+$"):
        question(**changes)


def test_parse_names_a_missing_field_and_a_stray_value() -> None:
    with pytest.raises(QuestionError, match="G901: topic: Field required"):
        parse({key: value for key, value in GOOD.items() if key != "topic"})
    with pytest.raises(QuestionError, match="stray"):
        parse("stray")


def test_text_may_span_lines() -> None:
    assert question(de={**GOOD_DE, "why": "Darum.\nUnd darum."}).de.why == "Darum.\nUnd darum."


@pytest.mark.parametrize(
    ("changes", "problem"),
    [
        pytest.param({"id": "B901"}, "id must start with G", id="id section"),
        pytest.param({"topic": "wetter"}, "unknown topic", id="topic"),
        pytest.param({"sign": "z999"}, "no drawing", id="sign"),
    ],
)
def test_label_problems(changes: dict[str, object], problem: str) -> None:
    assert problem in " ".join(label_problems(question(**changes), "G"))


@pytest.mark.parametrize(
    ("changes", "problem"),
    [
        pytest.param({"correct": []}, "correct must list", id="no answer"),
        pytest.param({"correct": [2, 0]}, "correct must list", id="unsorted"),
        pytest.param({"correct": [3]}, "correct must list", id="out of range"),
        pytest.param(
            {"en": {"q": "What?", "o": ["One", "Two"], "why": "Because."}},
            "the same options in German and English",
            id="unpaired",
        ),
        pytest.param(
            {"de": {"q": "Was?", "o": ["Eins", "Eins", "Drei"], "why": "Darum."}},
            "repeats an option",
            id="repeated",
        ),
        pytest.param(
            {"de": {"q": "Was?", "o": ["1 m", "2 m", "3 m"], "why": "Darum."}},
            "keep_order",
            id="numbers",
        ),
    ],
)
def test_option_problems(changes: dict[str, object], problem: str) -> None:
    assert problem in " ".join(option_problems(question(**changes)))


def test_bank_problems_find_duplicates() -> None:
    assert bank_problems([question(), question()]) == [
        "G901: duplicate 'G901'",
        "G901: duplicate 'Was gilt? [None]'",
    ]


def test_load_reports_every_problem(tmp_path: Path) -> None:
    directory = tmp_path
    entry = '[[questions]]\nid = "{id}"\ntopic = "wetter"\npoints = 5\ncorrect = [0]\n'
    entry += '[questions.de]\nq = "Was {id}?"\no = ["A", "B"]\nwhy = "D."\n'
    entry += '[questions.en]\nq = "What?"\no = ["A", "B"]\nwhy = "B."\n'
    (directory / "grundstoff.toml").write_text(entry.format(id="G001"), encoding="utf-8")
    (directory / "klasse-b.toml").write_text(
        entry.format(id="B001").replace("points = 5", 'points = "5"\ncolour = "red"')
        + entry.format(id="B002"),
        encoding="utf-8",
    )
    with pytest.raises(QuestionError) as raised:
        load(directory)
    assert [line.strip().split(": ")[:2] for line in str(raised.value).splitlines()[1:]] == [
        ["G001", "unknown topic 'wetter'"],
        ["B001", "points"],
        ["B001", "colour"],
        ["B002", "unknown topic 'wetter'"],
    ]


def test_load_needs_question_tables(tmp_path: Path) -> None:
    directory = tmp_path
    for name in ("grundstoff.toml", "klasse-b.toml"):
        (directory / name).write_text('title = "nothing"\n', encoding="utf-8")
    with pytest.raises(QuestionError, match="expected"):
        load(directory)
