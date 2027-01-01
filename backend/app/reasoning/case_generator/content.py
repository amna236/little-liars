"""Names for the abstract world. No logic lives here."""
PEOPLE = [
    ("ahmad", "Ahmad Aziz", "The family's chess tutor"), ("amna", "Amna Imran", "A concert violinist"),
    ("hasnain", "Hasnain Imran", "The victim's business partner"), ("ahlam", "Ahlam Amjad", "The estate lawyer"),
    ("fatir", "Fatir Bin Irfan", "The head gardener"), ("zoya", "Zoya Umar", "A gossip columnist"),
    ("abdul", "Abdul Rafay", "The family doctor"), ("manahil", "Manahil Ali", "An antiques dealer"),
    ("faraz", "Faraz Buttar", "The retired chauffeur"), ("abbas", "Abbas Khan", "A visiting novelist"),
]
# The victim is drawn from the same people as the suspects, and takes one of these roles instead.
VICTIM_ROLES = ["Owner of the house", "Head of the family", "A wealthy art collector"]
ROOMS = [("library", "Library"), ("kitchen", "Kitchen"), ("study", "Study"), ("ballroom", "Ballroom"),
         ("conservatory", "Conservatory"), ("cellar", "Cellar"), ("gallery", "Gallery"), ("lounge", "Lounge")]
WEAPONS = [("knife", "Carving knife"), ("candlestick", "Silver candlestick"), ("rope", "Curtain rope"),
           ("poison", "Vial of poison"), ("wrench", "Heavy wrench"), ("dagger", "Antique dagger")]
MOTIVES = [("inheritance", "Inheritance"), ("blackmail", "Blackmail"), ("jealousy", "Jealousy"),
           ("revenge", "Revenge"), ("money", "Unpaid debt to the victim")]
SECRETS = {"affair": "a secret meeting with a lover", "theft": "pocketing something valuable",
           "gambling": "a hidden gambling debt", "snooping": "reading private letters"}
# Door plans over room slots 0-5: connected, but never everything next to everything.
LAYOUTS = [
    [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 0), (1, 4)],
    [(0, 1), (1, 2), (2, 3), (3, 0), (2, 4), (4, 5), (5, 3)],
    [(0, 1), (0, 2), (1, 2), (2, 3), (3, 4), (3, 5), (4, 5)],
]
