# API examples

Real responses from seed 9102 (hard). Long lists are cut; `... n more` is not part of the API.
Regenerate with `python -m scripts.make_docs`.

## Generate a case

`POST /api/cases/generate` -> 201

Request
```json
{
  "difficulty": "hard",
  "seed": 9102
}
```
Response
```json
{
  "case_id": "ecfe7722a6594f568579c0a732ced4a6",
  "difficulty": "hard",
  "status": "open",
  "suspects": [
    {
      "id": "fatir",
      "name": "Fatir Bin Irfan",
      "description": "The head gardener",
      "composure": "calm",
      "confessed": false
    },
    {
      "id": "amna",
      "name": "Amna Imran",
      "description": "A concert violinist",
      "composure": "calm",
      "confessed": false
    },
    "... 3 more"
  ],
  "progress": {
    "rooms_searched": [],
    "evidence_found": 0,
    "questions_asked": 0,
    "confrontations": 0,
    "active_contradictions": 0
  }
}
```

## Case and suspect profiles

`GET /api/cases/{case_id}` -> 200

```json
{
  "case_id": "379fd066a9974230a491cc01b73c096e",
  "difficulty": "hard",
  "status": "open",
  "suspects": [
    {
      "id": "fatir",
      "name": "Fatir Bin Irfan",
      "description": "The head gardener",
      "composure": "calm",
      "confessed": false
    },
    {
      "id": "amna",
      "name": "Amna Imran",
      "description": "A concert violinist",
      "composure": "calm",
      "confessed": false
    },
    "... 3 more"
  ],
  "progress": {
    "rooms_searched": [],
    "evidence_found": 0,
    "questions_asked": 0,
    "confrontations": 0,
    "active_contradictions": 0
  }
}
```

## Briefing

`GET /api/cases/{case_id}/briefing` -> 200

```json
{
  "case_id": "379fd066a9974230a491cc01b73c096e",
  "title": "Murder in the Lounge",
  "summary": "Faraz Buttar was found dead in the lounge. The murder took place between 8:00 PM and 9:00 PM. 5 people were in the house.",
  "victim": {
    "id": "faraz",
    "name": "Faraz Buttar",
    "description": "A wealthy art collector"
  },
  "suspects": [
    {
      "id": "fatir",
      "name": "Fatir Bin Irfan",
      "description": "The head gardener"
    },
    {
      "id": "amna",
      "name": "Amna Imran",
      "description": "A concert violinist"
    },
    "... 3 more"
  ],
  "rooms": [
    {
      "id": "conservatory",
      "name": "Conservatory",
      "description": ""
    },
    {
      "id": "kitchen",
      "name": "Kitchen",
      "description": ""
    },
    "... 4 more"
  ],
  "doors": [
    [
      "conservatory",
      "kitchen"
    ],
    [
      "kitchen",
      "gallery"
    ],
    "... 5 more"
  ],
  "times": [
    {
      "time": 1,
      "label": "6:00 PM"
    },
    {
      "time": 2,
      "label": "6:30 PM"
    },
    "... 8 more"
  ],
  "murder_room_id": "lounge",
  "murder_window": [
    {
      "time": 5,
      "label": "8:00 PM"
    },
    {
      "time": 6,
      "label": "8:30 PM"
    },
    "... 1 more"
  ],
  "weapons": [
    {
      "id": "candlestick",
      "name": "Silver candlestick",
      "description": ""
    },
    {
      "id": "knife",
      "name": "Carving knife",
      "description": ""
    },
    "... 2 more"
  ],
  "motives": [
    {
      "id": "blackmail",
      "name": "Blackmail",
      "description": ""
    },
    {
      "id": "money",
      "name": "Unpaid debt to the victim",
      "description": ""
    },
    "... 3 more"
  ],
  "house_rules": [
    "Exactly one suspect is the killer, and they were alone with the victim at the murder.",
    "Nobody entered the murder room again until the body was found.",
    "... 4 more"
  ]
}
```

## Interrogate

`POST /api/cases/{case_id}/interrogate` -> 200

Request
```json
{
  "suspect_id": "fatir",
  "question": "location",
  "time": 3
}
```
Response
```json
{
  "interaction": {
    "id": "I001",
    "kind": "question",
    "suspect_id": "fatir",
    "prompt": "Where were you at 7:00 PM?",
    "answer": "I was in the conservatory at 7:00 PM.",
    "tone": "direct",
    "claims": [
      {
        "id": "C001",
        "speaker_id": "fatir",
        "modality": "assertion",
        "status": "active",
        "fact": {
          "predicate": "at",
          "args": [
            "fatir",
            "conservatory",
            "... 1 more"
          ],
          "text": "Fatir Bin Irfan was in the conservatory at 7:00 PM."
        },
        "interaction_id": "I001"
      }
    ]
  },
  "new_contradictions": []
}
```

## Search a room

`POST /api/cases/{case_id}/evidence/search` -> 200

Request
```json
{
  "room_id": "lounge"
}
```
Response
```json
{
  "room_id": "lounge",
  "found": [
    {
      "id": "E03",
      "kind": "fingerprint",
      "found_in": "lounge",
      "fact": {
        "predicate": "handled",
        "args": [
          "abbas",
          "dagger"
        ],
        "text": "Abbas Khan handled the antique dagger."
      },
      "text": "Fingerprint: Abbas Khan handled the antique dagger."
    },
    {
      "id": "E04",
      "kind": "cctv",
      "found_in": "lounge",
      "fact": {
        "predicate": "at",
        "args": [
          "manahil",
          "gallery",
          "... 1 more"
        ],
        "text": "Manahil Ali was in the gallery at 6:30 PM."
      },
      "text": "Camera still: Manahil Ali was in the gallery at 6:30 PM."
    },
    "... 4 more"
  ],
  "new_contradictions": [
    {
      "id": "Xa52e25f4",
      "strength": "physical",
      "claim_ids": [
        "C035"
      ],
      "evidence_ids": [
        "E05"
      ],
      "suspect_ids": [
        "fatir"
      ],
      "facts": [
        {
          "predicate": "motive",
          "args": [
            "fatir",
            "money"
          ],
          "text": "Fatir Bin Irfan had a motive: unpaid debt to the victim."
        },
        {
          "predicate": "no_motive",
          "args": [
            "fatir"
          ],
          "text": "Fatir Bin Irfan had no motive."
        }
      ],
      "explanation": "These statements cannot all be true: Fatir Bin Irfan had a motive: unpaid debt to the victim. (from evidence E05) Fatir Bin Irfan had no motive. (from Fatir Bin Irfan)"
    },
    {
      "id": "Xce44b14c",
      "strength": "physical",
      "claim_ids": [
        "C068"
      ],
      "evidence_ids": [
        "E04"
      ],
      "suspect_ids": [
        "manahil"
      ],
      "facts": [
        {
          "predicate": "at",
          "args": [
            "manahil",
            "gallery",
            "... 1 more"
          ],
          "text": "Manahil Ali was in the gallery at 6:30 PM."
        },
        {
          "predicate": "at",
          "args": [
            "manahil",
            "kitchen",
            "... 1 more"
          ],
          "text": "Manahil Ali was in the kitchen at 6:30 PM."
        }
      ],
      "explanation": "These statements cannot all be true: Manahil Ali was in the gallery at 6:30 PM. (from evidence E04) Manahil Ali was in the kitchen at 6:30 PM. (from Manahil Ali)"
    }
  ]
}
```

## Evidence

`GET /api/cases/{case_id}/evidence` -> 200

```json
{
  "evidence": [
    {
      "id": "E01",
      "kind": "sensor",
      "found_in": "library",
      "fact": {
        "predicate": "headcount",
        "args": [
          "kitchen",
          6,
          "... 1 more"
        ],
        "text": "There was nobody in the kitchen at 8:30 PM."
      },
      "text": "Motion sensor log: There was nobody in the kitchen at 8:30 PM."
    },
    {
      "id": "E02",
      "kind": "letter",
      "found_in": "gallery",
      "fact": {
        "predicate": "motive",
        "args": [
          "amna",
          "blackmail"
        ],
        "text": "Amna Imran had a motive: blackmail."
      },
      "text": "Letter: Amna Imran had a motive: blackmail."
    },
    "... 8 more"
  ]
}
```

## Present evidence

`POST /api/cases/{case_id}/evidence/E01/present` -> 200

Request
```json
{
  "suspect_id": "fatir"
}
```
Response
```json
{
  "interaction": {
    "id": "I127",
    "kind": "evidence",
    "suspect_id": "fatir",
    "prompt": "What can you tell me about this evidence?",
    "answer": "I can't help you with that.",
    "tone": "uncertain",
    "claims": []
  },
  "contradictions": [
    {
      "id": "X7bef7fab",
      "strength": "physical",
      "claim_ids": [
        "C006"
      ],
      "evidence_ids": [
        "E01"
      ],
      "suspect_ids": [
        "fatir"
      ],
      "facts": [
        {
          "predicate": "at",
          "args": [
            "fatir",
            "kitchen",
            "... 1 more"
          ],
          "text": "Fatir Bin Irfan was in the kitchen at 8:30 PM."
        },
        {
          "predicate": "headcount",
          "args": [
            "kitchen",
            6,
            "... 1 more"
          ],
          "text": "There was nobody in the kitchen at 8:30 PM."
        }
      ],
      "explanation": "These statements cannot all be true: Fatir Bin Irfan was in the kitchen at 8:30 PM. (from Fatir Bin Irfan) There was nobody in the kitchen at 8:30 PM. (from evidence E01)"
    },
    {
      "id": "Xa52e25f4",
      "strength": "physical",
      "claim_ids": [
        "C035"
      ],
      "evidence_ids": [
        "E05"
      ],
      "suspect_ids": [
        "fatir"
      ],
      "facts": [
        {
          "predicate": "motive",
          "args": [
            "fatir",
            "money"
          ],
          "text": "Fatir Bin Irfan had a motive: unpaid debt to the victim."
        },
        {
          "predicate": "no_motive",
          "args": [
            "fatir"
          ],
          "text": "Fatir Bin Irfan had no motive."
        }
      ],
      "explanation": "These statements cannot all be true: Fatir Bin Irfan had a motive: unpaid debt to the victim. (from evidence E05) Fatir Bin Irfan had no motive. (from Fatir Bin Irfan)"
    },
    "... 2 more"
  ]
}
```

## Testimonies

`GET /api/cases/{case_id}/testimonies` -> 200

```json
{
  "interactions": [
    {
      "id": "I001",
      "kind": "question",
      "suspect_id": "fatir",
      "prompt": "Where were you at 7:00 PM?",
      "answer": "I was in the conservatory at 7:00 PM.",
      "tone": "direct",
      "claims": [
        {
          "id": "C001",
          "speaker_id": "fatir",
          "modality": "assertion",
          "status": "active",
          "fact": {
            "predicate": "at",
            "args": [
              "fatir",
              "conservatory",
              "... 1 more"
            ],
            "text": "Fatir Bin Irfan was in the conservatory at 7:00 PM."
          },
          "interaction_id": "I001"
        }
      ]
    },
    {
      "id": "I002",
      "kind": "question",
      "suspect_id": "fatir",
      "prompt": "Where were you at 6:00 PM?",
      "answer": "I was in the library at 6:00 PM.",
      "tone": "direct",
      "claims": [
        {
          "id": "C002",
          "speaker_id": "fatir",
          "modality": "assertion",
          "status": "active",
          "fact": {
            "predicate": "at",
            "args": [
              "fatir",
              "library",
              "... 1 more"
            ],
            "text": "Fatir Bin Irfan was in the library at 6:00 PM."
          },
          "interaction_id": "I002"
        }
      ]
    },
    "... 125 more"
  ]
}
```

## Contradictions

`GET /api/cases/{case_id}/contradictions` -> 200

```json
{
  "contradictory": true,
  "contradictions": [
    {
      "id": "X132cc4d8",
      "strength": "physical",
      "claim_ids": [
        "C041"
      ],
      "evidence_ids": [
        "E10"
      ],
      "suspect_ids": [
        "amna"
      ],
      "facts": [
        {
          "predicate": "at",
          "args": [
            "amna",
            "conservatory",
            "... 1 more"
          ],
          "text": "Amna Imran was in the conservatory at 8:30 PM."
        },
        {
          "predicate": "at",
          "args": [
            "amna",
            "kitchen",
            "... 1 more"
          ],
          "text": "Amna Imran was in the kitchen at 8:30 PM."
        }
      ],
      "explanation": "These statements cannot all be true: Amna Imran was in the conservatory at 8:30 PM. (from evidence E10) Amna Imran was in the kitchen at 8:30 PM. (from Amna Imran)"
    },
    {
      "id": "X7bef7fab",
      "strength": "physical",
      "claim_ids": [
        "C006"
      ],
      "evidence_ids": [
        "E01"
      ],
      "suspect_ids": [
        "fatir"
      ],
      "facts": [
        {
          "predicate": "at",
          "args": [
            "fatir",
            "kitchen",
            "... 1 more"
          ],
          "text": "Fatir Bin Irfan was in the kitchen at 8:30 PM."
        },
        {
          "predicate": "headcount",
          "args": [
            "kitchen",
            6,
            "... 1 more"
          ],
          "text": "There was nobody in the kitchen at 8:30 PM."
        }
      ],
      "explanation": "These statements cannot all be true: Fatir Bin Irfan was in the kitchen at 8:30 PM. (from Fatir Bin Irfan) There was nobody in the kitchen at 8:30 PM. (from evidence E01)"
    },
    "... 5 more"
  ]
}
```

## Confront

`POST /api/cases/{case_id}/confront` -> 200

Request
```json
{
  "suspect_id": "amna",
  "contradiction_id": "X132cc4d8"
}
```
Response
```json
{
  "response": "admit",
  "interaction": {
    "id": "I128",
    "kind": "confrontation",
    "suspect_id": "amna",
    "prompt": "How do you explain this? Amna Imran was in the conservatory at 8:30 PM. Amna Imran was in the kitchen at 8:30 PM.",
    "answer": "Enough. I'll tell you the truth. I was in the conservatory at 8:30 PM.",
    "tone": "broken",
    "claims": [
      {
        "id": "C171",
        "speaker_id": "amna",
        "modality": "assertion",
        "status": "active",
        "fact": {
          "predicate": "at",
          "args": [
            "amna",
            "conservatory",
            "... 1 more"
          ],
          "text": "Amna Imran was in the conservatory at 8:30 PM."
        },
        "interaction_id": "I128"
      }
    ]
  },
  "withdrawn_claim_ids": [
    "C041"
  ],
  "composure": "shaken",
  "confessed": false,
  "new_contradictions": []
}
```

## Timeline

`GET /api/cases/{case_id}/timeline` -> 200

```json
{
  "rows": [
    {
      "person_id": "fatir",
      "slots": [
        {
          "time": 1,
          "label": "6:00 PM",
          "state": "consistent",
          "entries": [
            {
              "room_id": "library",
              "source": "claim",
              "source_id": "C002",
              "speaker_id": "fatir",
              "status": "active"
            }
          ]
        },
        {
          "time": 2,
          "label": "6:30 PM",
          "state": "consistent",
          "entries": [
            {
              "room_id": "library",
              "source": "claim",
              "source_id": "C003",
              "speaker_id": "fatir",
              "status": "active"
            },
            {
              "room_id": "library",
              "source": "claim",
              "source_id": "C055",
              "speaker_id": "amna",
              "status": "active"
            }
          ]
        },
        "... 8 more"
      ]
    },
    {
      "person_id": "amna",
      "slots": [
        {
          "time": 1,
          "label": "6:00 PM",
          "state": "consistent",
          "entries": [
            {
              "room_id": "conservatory",
              "source": "claim",
              "source_id": "C036",
              "speaker_id": "amna",
              "status": "active"
            },
            {
              "room_id": "conservatory",
              "source": "claim",
              "source_id": "C113",
              "speaker_id": "ahmad",
              "status": "active"
            }
          ]
        },
        {
          "time": 2,
          "label": "6:30 PM",
          "state": "consistent",
          "entries": [
            {
              "room_id": "library",
              "source": "claim",
              "source_id": "C023",
              "speaker_id": "fatir",
              "status": "active"
            },
            {
              "room_id": "library",
              "source": "claim",
              "source_id": "C037",
              "speaker_id": "amna",
              "status": "active"
            }
          ]
        },
        "... 8 more"
      ]
    },
    "... 4 more"
  ]
}
```

## Deductions

`GET /api/cases/{case_id}/deductions` -> 200

```json
{
  "proven": [
    {
      "predicate": "at",
      "args": [
        "abbas",
        "cellar",
        "... 1 more"
      ],
      "text": "Abbas Khan was in the cellar at 6:30 PM."
    },
    {
      "predicate": "at",
      "args": [
        "abbas",
        "cellar",
        "... 1 more"
      ],
      "text": "Abbas Khan was in the cellar at 7:30 PM."
    },
    "... 51 more"
  ],
  "ambiguous": [
    {
      "question": "Where was Abbas Khan at 10:30 PM?",
      "options": [
        {
          "predicate": "at",
          "args": [
            "abbas",
            "cellar",
            "... 1 more"
          ],
          "text": "Abbas Khan was in the cellar at 10:30 PM."
        },
        {
          "predicate": "at",
          "args": [
            "abbas",
            "kitchen",
            "... 1 more"
          ],
          "text": "Abbas Khan was in the kitchen at 10:30 PM."
        }
      ]
    },
    {
      "question": "Where was Abbas Khan at 8:00 PM?",
      "options": [
        {
          "predicate": "at",
          "args": [
            "abbas",
            "kitchen",
            "... 1 more"
          ],
          "text": "Abbas Khan was in the kitchen at 8:00 PM."
        },
        {
          "predicate": "at",
          "args": [
            "abbas",
            "library",
            "... 1 more"
          ],
          "text": "Abbas Khan was in the library at 8:00 PM."
        },
        "... 1 more"
      ]
    },
    "... 12 more"
  ],
  "explanations": [
    {
      "suspect_id": "fatir",
      "possible": true,
      "explained_clue_ids": [
        "C001",
        "C002",
        "... 166 more"
      ],
      "assumptions": [
        "Fatir Bin Irfan lied when they said: Fatir Bin Irfan was in the kitchen at 8:30 PM.",
        "Amna Imran is innocent but lied about where they were at 6:30 PM.",
        "... 1 more"
      ],
      "ruled_out_by": []
    },
    {
      "suspect_id": "amna",
      "possible": false,
      "explained_clue_ids": [],
      "assumptions": [],
      "ruled_out_by": [
        "E10"
      ]
    },
    "... 3 more"
  ],
  "best_explanation": [
    "fatir"
  ]
}
```

## NPC debug (needs LITTLE_LIARS_DEBUG=true)

`GET /api/cases/{case_id}/debug/npcs/fatir` -> 200

```json
{
  "suspect_id": "fatir",
  "is_killer": true,
  "pressure": 0,
  "threshold": 5,
  "confessed": false,
  "knowledge": [
    {
      "predicate": "at",
      "args": [
        "ahmad",
        "cellar",
        "... 1 more"
      ],
      "text": "Ahmad Aziz was in the cellar at 8:00 PM."
    },
    {
      "predicate": "at",
      "args": [
        "ahmad",
        "conservatory",
        "... 1 more"
      ],
      "text": "Ahmad Aziz was in the conservatory at 7:00 PM."
    },
    "... 37 more"
  ],
  "beliefs": [
    {
      "fact": {
        "predicate": "at",
        "args": [
          "ahmad",
          "cellar",
          "... 1 more"
        ],
        "text": "Ahmad Aziz was in the cellar at 8:30 PM."
      },
      "entrenchment": 0
    },
    {
      "fact": {
        "predicate": "at",
        "args": [
          "amna",
          "library",
          "... 1 more"
        ],
        "text": "Amna Imran was in the library at 7:00 PM."
      },
      "entrenchment": 0
    },
    "... 5 more"
  ],
  "detective_model": [
    {
      "fact": {
        "predicate": "headcount",
        "args": [
          "kitchen",
          6,
          "... 1 more"
        ],
        "text": "There was nobody in the kitchen at 8:30 PM."
      },
      "entrenchment": 3
    }
  ],
  "secret": null,
  "true_route": {
    "5": "cellar",
    "7": "cellar",
    "3": "conservatory",
    "9": "conservatory",
    "4": "kitchen",
    "8": "kitchen",
    "1": "library",
    "10": "library",
    "2": "library",
    "6": "lounge"
  },
  "story": {
    "5": "cellar",
    "7": "cellar",
    "3": "conservatory",
    "9": "conservatory",
    "4": "kitchen",
    "8": "kitchen",
    "1": "library",
    "10": "library",
    "2": "library",
    "6": "kitchen"
  },
  "hidden_times": [
    6
  ],
  "plan": [
    {
      "name": "claim_location(6,kitchen)",
      "cost": 1,
      "preconditions": [
        "open(6)",
        "story(5,cellar)"
      ],
      "add": [
        "covered(6)",
        "story(6,kitchen)"
      ],
      "delete": [
        "open(6)"
      ]
    },
    {
      "name": "deny_motive",
      "cost": 1,
      "preconditions": [
        "motive_unknown"
      ],
      "add": [
        "motive_answered"
      ],
      "delete": []
    },
    "... 2 more"
  ],
  "revision_log": []
}
```

## Export

`GET /api/cases/{case_id}/export` -> 200

```json
{
  "format": "little-liars-save",
  "version": 1,
  "case_id": "379fd066a9974230a491cc01b73c096e",
  "payload": "gAAAAABrMBJJWMQbcUYM_-E0xY0WB_CnB3nKXvrMBblm1OXkVsLzhv826cXU..."
}
```

## Import

`POST /api/cases/import` -> 201

Request
```json
{
  "format": "little-liars-save",
  "version": 1,
  "payload": "gAAAAABrMBJJWMQbcUYM_-E0xY0WB_CnB3nKXvrMBblm1OXkVsLzhv826cXU...",
  "overwrite": true
}
```
Response
```json
{
  "case_id": "379fd066a9974230a491cc01b73c096e",
  "difficulty": "hard",
  "status": "open",
  "suspects": [
    {
      "id": "fatir",
      "name": "Fatir Bin Irfan",
      "description": "The head gardener",
      "composure": "calm",
      "confessed": false
    },
    {
      "id": "amna",
      "name": "Amna Imran",
      "description": "A concert violinist",
      "composure": "shaken",
      "confessed": false
    },
    "... 3 more"
  ],
  "progress": {
    "rooms_searched": [
      "lounge",
      "conservatory",
      "... 4 more"
    ],
    "evidence_found": 10,
    "questions_asked": 127,
    "confrontations": 1,
    "active_contradictions": 5
  }
}
```

## Error

`POST /api/cases/{case_id}/interrogate` -> 422

Request
```json
{
  "suspect_id": "fatir",
  "question": "location"
}
```
Response
```json
{
  "error": {
    "code": "invalid_request",
    "message": "The request is not valid.",
    "details": [
      "body: Value error, a 'location' question takes exactly: time"
    ]
  }
}
```

## Accuse

`POST /api/cases/{case_id}/accuse` -> 200

Request
```json
{
  "suspect_id": "fatir",
  "weapon_id": "dagger",
  "motive_id": "money"
}
```
Response
```json
{
  "verdict": "solved",
  "culprit_correct": true,
  "weapon_correct": true,
  "motive_correct": true,
  "proven_by_your_clues": true,
  "explanation": [
    "Fatir Bin Irfan killed Faraz Buttar in the lounge at 8:30 PM with the antique dagger.",
    "Fatir Bin Irfan had a motive: unpaid debt to the victim.",
    "... 4 more"
  ],
  "solution": {
    "suspect_id": "fatir",
    "weapon_id": "dagger",
    "motive_id": "money",
    "time": {
      "time": 6,
      "label": "8:30 PM"
    },
    "room_id": "lounge"
  }
}
```
