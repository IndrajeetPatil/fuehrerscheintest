"""Load the question bank (questions/*.toml) and check every entry."""

lazy import re
lazy import tomllib
lazy from pathlib import Path
lazy from typing import Annotated, Final

lazy from pydantic import AfterValidator, BaseModel, ConfigDict, Field, ValidationError

lazy from laws import law_url
lazy from signs import SIGNS

# Each file holds one section of the exam: G for Grundstoff, B for Zusatzstoff Klasse B.
SECTIONS: Final = frozendict({"G": "grundstoff.toml", "B": "klasse-b.toml"})
TOPICS: Final = frozendict({
    "gefahren": ("Gefahrenlehre", "Hazard awareness"),
    "verhalten": ("Verhalten im Straßenverkehr", "Behaviour in traffic"),
    "vorfahrt": ("Vorfahrt und Vorrang", "Right of way"),
    "zeichen": ("Verkehrszeichen", "Traffic signs"),
    "umwelt": ("Umweltschutz", "Environmental protection"),
    "technik": ("Technik", "Vehicle technology"),
    "eignung": ("Eignung und Befähigung", "Fitness and licences"),
    "betrieb": ("Betrieb der Fahrzeuge", "Operating vehicles"),
})
NUMERIC: Final = re.compile(r"\d")


class QuestionError(ValueError):
    """The question bank is malformed."""


def linkable(reference: str) -> str:
    """A legal reference, once it is known to have a link."""
    law_url(reference)
    return reference


# Non-empty text without stray whitespace around it.
type Trimmed = Annotated[str, Field(pattern=r"^\S(?s:.*\S)?\Z")]


class Entry(BaseModel):
    """A TOML table with exactly the declared keys and types, never coerced."""

    # Python's own regular expressions know every whitespace character `str.strip` does.
    model_config = ConfigDict(extra="forbid", frozen=True, regex_engine="python-re", strict=True)


class Text(Entry):
    """A question, its options (keyed A to D in the app) and its explanation in one language."""

    q: Trimmed
    o: Annotated[list[Trimmed], Field(min_length=2, max_length=4)]
    why: Trimmed


class Question(Entry):
    """One `[[questions]]` entry."""

    id: Annotated[str, Field(pattern=r"^[GB][0-9]{3}\Z")]
    topic: str
    points: Annotated[int, Field(ge=2, le=5)]
    correct: list[Annotated[int, Field(ge=0)]]
    de: Text
    en: Text
    sign: str | None = None
    law: Annotated[str, AfterValidator(linkable)] | None = None
    keep_order: bool = False

    @property
    def section(self) -> str:
        """The section letter the id starts with."""
        return self.id[0]


def parse(entry: object) -> Question:
    """One entry, or an error naming every missing, unknown or malformed field."""
    try:
        return Question.model_validate(entry)
    except ValidationError as error:
        name = entry.get("id") if isinstance(entry, dict) else entry
        raise QuestionError(
            "\n  ".join(
                f"{name}: {'.'.join(map(str, issue['loc']))}: {issue['msg']}"
                for issue in error.errors()
            )
        ) from error


def label_problems(question: Question, section: str) -> list[str]:
    """The id must belong to the file's section, and topic and sign must be known."""
    checks = (
        (question.section != section, f"id must start with {section}"),
        (question.topic not in TOPICS, f"unknown topic {question.topic!r}"),
        (
            question.sign is not None and question.sign not in SIGNS,
            f"no drawing for sign {question.sign!r}",
        ),
    )
    return [f"{question.id}: {message}" for failed, message in checks if failed]


def option_problems(question: Question) -> list[str]:
    """Options must pair up across languages, and the key must point at them."""
    count = len(question.de.o)
    problems: list[str] = []
    if len(question.en.o) != count:
        problems.append(f"{question.id}: needs the same options in German and English")
    if len(set(question.de.o)) != count:
        problems.append(f"{question.id}: repeats an option")
    correct = question.correct
    if not correct or correct != sorted(set(correct)) or correct[-1] >= count:
        problems.append(f"{question.id}: correct must list option indices once, in order")
    numeric = all(NUMERIC.match(option) for option in question.de.o)
    if numeric and not question.keep_order:
        problems.append(f"{question.id}: numeric options need keep_order = true")
    return problems


def bank_problems(questions: list[Question]) -> list[str]:
    """Ids, and German wordings with their sign, must be unique across the bank."""
    problems: list[str] = []
    seen: set[str] = set()
    for question in questions:
        wording = f"{question.de.q} [{question.sign}]"
        for key in (question.id, wording):
            if key in seen:
                problems.append(f"{question.id}: duplicate {key!r}")
            seen.add(key)
    return problems


def entries(directory: Path) -> list[tuple[str, object]]:
    """Every `[[questions]]` entry with its file's section, Grundstoff first."""
    found: list[tuple[str, object]] = []
    for section, name in SECTIONS.items():
        document = tomllib.loads((directory / name).read_text(encoding="utf-8"))
        tables = document.get("questions")
        if not isinstance(tables, list):
            msg = f"{name}: expected [[questions]] entries"
            raise QuestionError(msg)
        found.extend((section, table) for table in tables)
    return found


def load(directory: Path) -> list[Question]:
    """Every question, Grundstoff first, failing with every problem found."""
    questions: list[Question] = []
    problems: list[str] = []
    for section, entry in entries(directory):
        try:
            question = parse(entry)
        except QuestionError as error:
            problems.append(str(error))
        else:
            questions.append(question)
            problems += [*label_problems(question, section), *option_problems(question)]
    problems += bank_problems(questions)
    if problems:
        raise QuestionError("question problems:\n  " + "\n  ".join(problems))
    return questions
