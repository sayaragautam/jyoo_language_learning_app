from django.core.management.base import BaseCommand
from django.utils.text import slugify

from apps.lessons.models import Lesson, PracticeGame, PracticePair, Question


SECTIONS = [
    ("Bahal Basics", "First words for entering the courtyard.", "#1CB0F6"),
    ("Family & Home", "Words heard around kitchens and rooftops.", "#58CC02"),
    ("Market Moves", "Phrases for tea, snacks, and brave bargaining.", "#FFCF4F"),
    ("Stories & Streets", "Directions, memories, and tiny legends.", "#FF8B5C"),
    ("Tea Shop Talk", "Small orders, prices, and polite repeats.", "#CFF0FD"),
    ("Real Street Practice", "Useful courtyard sentences from words you already trust.", "#F7E7DF"),
]

LESSONS = [
    ("Sorry & Thank You", "Soft words that open doors", "cute", [("Sorry", "chya ma"), ("Thank you", "lasakusa"), ("Stop", "ase")]),
    ("Please Stop", "Ask clearly and kindly", "dogged", [("Please", "binti"), ("Stop", "ase"), ("Fire", "mim")]),
    ("Morning Hello", "Start the day like a neighbor", "delighted", [("Good morning", "subhay"), ("Thank you", "lasakusa"), ("Welcome", "subhay")]),
    ("Yes, No, Maybe", "Tiny answers, big use", "neutral", [("Yes", "kha"), ("No", "makhu"), ("Okay", "jyu")]),
    ("Thank You", "Gratitude with Jyoo flair", "joy", [("Thank you", "lasakusa"), ("Please", "binti"), ("No", "makhu")]),
    ("See You Again", "Leave without vanishing", "excited", [("See you", "yana"), ("Again", "puna"), ("Thank you", "lasakusa")]),
    ("Mother, Father", "Family names that matter", "delighted", [("Mother", "maa"), ("Father", "baa"), ("Home", "chhen")]),
    ("Big & Small", "Describe people and things", "cute", [("Big", "thulo"), ("Small", "chhota"), ("Home", "chhen")]),
    ("Come Here", "Useful home commands", "dogged", [("Come", "wa"), ("Here", "thwo"), ("Please", "binti")]),
    ("Eat & Drink", "Kitchen survival words", "joy", [("Rice", "ja"), ("Tea", "chaa"), ("Eat", "na")]),
    ("Where Is It?", "Find things fast", "neutral", [("Where", "gana"), ("Home", "chhen"), ("Tea", "chaa")]),
    ("I Am Learning", "Say your learner truth", "excited", [("I", "ji"), ("Learn", "sikay"), ("Nepalbhasa", "Nepalbhasa")]),
    ("How Much?", "Ask prices without panic", "dogged", [("How much", "guli"), ("Tea", "chaa"), ("Where", "gana")]),
    ("Give Me Tea", "Order like a regular", "cute", [("Give", "biu"), ("Tea", "chaa"), ("Please", "binti")]),
    ("This One", "Point, choose, confirm", "neutral", [("This", "thwo"), ("One", "chha"), ("Give", "biu")]),
    ("Too Expensive", "Dramatic but polite", "dogged", [("Expensive", "maha"), ("Cheap", "sasto"), ("This", "thwo")]),
    ("Delicious", "Compliment the cook", "joy", [("Delicious", "mitho"), ("Rice", "ja"), ("Tea", "chaa")]),
    ("Pack It", "Take snacks home", "excited", [("Pack", "lapte"), ("This", "thwo"), ("Please", "binti")]),
    ("Left & Right", "Navigate the alley maze", "dogged", [("Left", "dabu"), ("Right", "jwa"), ("Go", "ya")]),
    ("Temple Nearby", "Ask where landmarks live", "delighted", [("Temple", "dega"), ("Nearby", "neta"), ("Where", "gana")]),
    ("Listen Carefully", "Catch the old stories", "neutral", [("Listen", "nya"), ("Carefully", "ramro"), ("Please", "binti")]),
    ("I Remember", "Talk about memory", "joy", [("Remember", "samjhay"), ("I", "ji"), ("Home", "chhen")]),
    ("Say It Again", "Ask for one more try", "cute", [("Again", "puna"), ("Say", "dha"), ("Please", "binti")]),
    ("Courtyard Keeper", "Review your first journey", "excited", [("I learn Nepalbhasa", "ji Nepalbhasa sikay"), ("Temple nearby", "dega neta"), ("Thank you, see you", "subhay yana")]),
    ("Tea First", "Order the one thing everyone understands", "delighted", [("Tea", "chaa"), ("Give", "biu"), ("Please", "binti")]),
    ("Ask The Price", "Start bargaining without over-talking", "dogged", [("How much", "guli"), ("This", "thwo"), ("Cheap", "sasto")]),
    ("Not That One", "Choose, refuse, and keep it kind", "neutral", [("This", "thwo"), ("No", "makhu"), ("Okay", "jyu")]),
    ("Good Food", "Praise the kitchen properly", "joy", [("Delicious", "mitho"), ("Rice", "ja"), ("Thank you", "lasakusa")]),
    ("Bring It Here", "Tiny commands for real rooms", "cute", [("Come", "wa"), ("Here", "thwo"), ("Give", "biu")]),
    ("Repeat Please", "Ask again when the sound is fast", "dogged", [("Again", "puna"), ("Say", "dha"), ("Please", "binti")]),
    ("Find The Temple", "Ask directions without a full speech", "delighted", [("Where", "gana"), ("Temple", "dega"), ("Nearby", "neta")]),
    ("Turn In The Alley", "Left, right, go", "neutral", [("Left", "dabu"), ("Right", "jwa"), ("Go", "ya")]),
    ("Listen Better", "Slow practice for real conversations", "dogged", [("Listen", "nya"), ("Carefully", "ramro"), ("Again", "puna")]),
    ("I Am A Learner", "Say your beginner sentence with pride", "excited", [("I", "ji"), ("Nepalbhasa", "Nepalbhasa"), ("Learn", "sikay")]),
    ("Home Memory", "Talk about where words live", "joy", [("Remember", "samjhay"), ("Home", "chhen"), ("Mother", "maa")]),
    ("Polite Exit", "End a small conversation cleanly", "cute", [("Thank you", "lasakusa"), ("See you", "yana"), ("Again", "puna")]),
]

PRACTICE_GAMES = [
    {
        "title": "Word Links",
        "slug": "word-links",
        "subtitle": "Connect words to meaning",
        "description": "A calm matching round for fresh vocabulary.",
        "game_type": PracticeGame.MATCH,
        "reward_points": 5,
        "color": "#FFCF4F",
        "pairs": [("Good morning", "subhay"), ("Please", "binti"), ("Stop", "ase"), ("Sorry", "chya ma"), ("Thank you", "lasakusa"), ("No", "makhu")],
    },
    {
        "title": "Market Sprint",
        "slug": "market-sprint",
        "subtitle": "Tea, price, and snack words",
        "description": "Quick pairs for bazaar survival phrases.",
        "game_type": PracticeGame.SPEED,
        "reward_points": 8,
        "color": "#CFF0FD",
        "pairs": [("Tea", "chaa"), ("Rice", "ja"), ("Give", "biu"), ("How much", "guli"), ("Expensive", "maha"), ("Delicious", "mitho")],
    },
    {
        "title": "Bahal Memory",
        "slug": "bahal-memory",
        "subtitle": "Remember courtyard words",
        "description": "A memory-flavored matching set for home and street words.",
        "game_type": PracticeGame.MEMORY,
        "reward_points": 6,
        "color": "#E9F7D7",
        "pairs": [("Home", "chhen"), ("Temple", "dega"), ("Nearby", "neta"), ("Left", "dabu"), ("Right", "jwa"), ("Listen", "nya")],
    },
    {
        "title": "Friend Warmup",
        "slug": "friend-warmup",
        "subtitle": "Tiny phrases before duels",
        "description": "A social-practice set ready for friend challenges later.",
        "game_type": PracticeGame.MATCH,
        "reward_points": 7,
        "color": "#F7E7DF",
        "pairs": [("See you", "yana"), ("Again", "puna"), ("Say", "dha"), ("I", "ji"), ("Learn", "sikay"), ("Remember", "samjhay")],
    },
]

DEVANAGARI = {
    "ase": "असे",
    "baa": "बा",
    "binti": "बिन्ती",
    "biu": "बिउ",
    "chaa": "चा",
    "chha": "छ",
    "chhen": "छें",
    "chhota": "छोटा",
    "chya ma": "छ्य मा",
    "dabu": "दाबु",
    "dega": "देग",
    "dega neta": "देग नेता",
    "dha": "धा",
    "gana": "गन",
    "guli": "गुलि",
    "ja": "जा",
    "ji": "जि",
    "ji Nepalbhasa sikay": "जि नेपालभाषा सिकय",
    "jwa": "ज्व",
    "jyu": "ज्यु",
    "kha": "ख",
    "lapte": "लप्ते",
    "lasakusa": "लसकुसा",
    "maa": "मा",
    "maha": "मह",
    "makhu": "मखु",
    "mim": "मिम",
    "mitho": "मिठो",
    "na": "न",
    "Nepalbhasa": "नेपालभाषा",
    "neta": "नेता",
    "nya": "न्य",
    "puna": "पुना",
    "ramro": "राम्रो",
    "samjhay": "सम्झय",
    "sasto": "सस्तो",
    "sikay": "सिकय",
    "subhay": "सुभाय",
    "thulo": "थुलो",
    "thwo": "थ्वो",
    "wa": "वा",
    "ya": "या",
    "yana": "याना",
    "subhay yana": "सुभाय याना",
}


def pronunciation_map(*values):
    mapping = {}
    for value in values:
        if isinstance(value, str):
            clean = value.strip("?!., ")
            if clean in DEVANAGARI:
                mapping[value] = DEVANAGARI[clean]
        elif isinstance(value, list):
            mapping.update(pronunciation_map(*value))
    return mapping


def wrong_terms(correct, terms):
    words = [english for english, _newari in terms if english != correct]
    fallback = ["Please", "Tea", "Temple", "Home", "Good morning", "No"]
    return (words + [word for word in fallback if word != correct])[:3]


class Command(BaseCommand):
    help = "Seed Jyoo curriculum lessons and practice games into the backend database."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing lesson and practice-game content before seeding.",
        )

    def handle(self, *args, **options):
        if options["reset"]:
            Question.objects.all().delete()
            Lesson.objects.all().delete()
            PracticePair.objects.all().delete()
            PracticeGame.objects.all().delete()

        for index, (title, description, mood, terms) in enumerate(LESSONS, start=1):
            section_title, section_subtitle, section_color = SECTIONS[(index - 1) // 6]
            lesson, _ = Lesson.objects.update_or_create(
                slug=f"{index}-{slugify(title)}",
                defaults={
                    "title": title,
                    "description": description,
                    "section_title": section_title,
                    "section_subtitle": section_subtitle,
                    "section_color": section_color,
                    "mood": mood,
                    "order": index,
                    "is_active": True,
                },
            )
            lesson.questions.all().delete()
            first_en, first_local = terms[0]
            second_en, second_local = terms[1]
            third_en, third_local = terms[2]
            questions = [
                {
                    "prompt": f"How do you say \"{first_en}\"?",
                    "question_type": Question.MULTIPLE_CHOICE,
                    "correct_answer": [first_local],
                    "choices": [first_local, second_local, third_local, "mim"],
                    "repeat": 2 if index <= 6 else 1,
                    "loose_heart": [False, True] if index <= 6 else [False],
                },
                {
                    "prompt": f"What does \"{second_local}\" mean?",
                    "question_type": Question.MULTIPLE_CHOICE,
                    "correct_answer": [second_en],
                    "choices": [second_en, *wrong_terms(second_en, terms)],
                    "repeat": 1,
                    "loose_heart": [False],
                },
                {
                    "prompt": f"Choose \"{third_en}\".",
                    "question_type": Question.MULTIPLE_CHOICE,
                    "correct_answer": [third_local],
                    "choices": [third_local, first_local, second_local, "ase"],
                    "repeat": 1,
                    "loose_heart": [True],
                },
                {
                    "prompt": f"Build \"{first_en} {second_en}\".",
                    "question_type": Question.FILL_BLANK,
                    "correct_answer": [first_local, second_local],
                    "choices": [first_local, second_local, third_local, "binti"],
                    "repeat": 1,
                    "loose_heart": [False],
                },
            ]
            for order, question in enumerate(questions, start=1):
                question["pronunciations"] = pronunciation_map(
                    question.get("correct_answer", []),
                    question.get("choices", []),
                )
                Question.objects.create(lesson=lesson, order=order, **question)

        for order, game_data in enumerate(PRACTICE_GAMES, start=1):
            pairs = game_data["pairs"]
            defaults = {key: value for key, value in game_data.items() if key != "pairs"}
            defaults.update({"order": order, "is_active": True})
            game, _ = PracticeGame.objects.update_or_create(slug=game_data["slug"], defaults=defaults)
            game.pairs.all().delete()
            for pair_order, (prompt, answer) in enumerate(pairs, start=1):
                PracticePair.objects.create(game=game, prompt=prompt, answer=answer, order=pair_order)

        lesson_count = len(LESSONS)
        self.stdout.write(self.style.SUCCESS(f"Seeded {lesson_count} lessons, {lesson_count * 4} questions, 4 practice games, and 24 practice pairs."))
