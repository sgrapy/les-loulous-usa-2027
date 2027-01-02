export const SCHEMAS={
  "plates": {
    "code": [
      "text",
      "",
      64
    ],
    "points": [
      "int",
      50,
      1,
      1000
    ]
  },
  "bingo": {
    "code": [
      "text",
      "",
      64
    ],
    "name": [
      "text",
      "",
      150
    ],
    "icon": [
      "text",
      "🧭",
      24
    ],
    "items": [
      "array",
      [
        {
          "code": "item-01",
          "label": "À personnaliser 1",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-02",
          "label": "À personnaliser 2",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-03",
          "label": "À personnaliser 3",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-04",
          "label": "À personnaliser 4",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-05",
          "label": "À personnaliser 5",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-06",
          "label": "À personnaliser 6",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-07",
          "label": "À personnaliser 7",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-08",
          "label": "À personnaliser 8",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-09",
          "label": "À personnaliser 9",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-10",
          "label": "À personnaliser 10",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-11",
          "label": "À personnaliser 11",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-12",
          "label": "À personnaliser 12",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-13",
          "label": "À personnaliser 13",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-14",
          "label": "À personnaliser 14",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-15",
          "label": "À personnaliser 15",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-16",
          "label": "À personnaliser 16",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-17",
          "label": "À personnaliser 17",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-18",
          "label": "À personnaliser 18",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-19",
          "label": "À personnaliser 19",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-20",
          "label": "À personnaliser 20",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-21",
          "label": "À personnaliser 21",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-22",
          "label": "À personnaliser 22",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-23",
          "label": "À personnaliser 23",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-24",
          "label": "À personnaliser 24",
          "icon": "🧭",
          "hint": ""
        },
        {
          "code": "item-25",
          "label": "À personnaliser 25",
          "icon": "🧭",
          "hint": ""
        }
      ]
    ]
  },
  "photo": {
    "code": [
      "text",
      "",
      64
    ],
    "title": [
      "text",
      "",
      150
    ],
    "category": [
      "text",
      "Exploration",
      80
    ],
    "destination": [
      "text",
      "Partout",
      100
    ],
    "difficulty": [
      "enum",
      "facile",
      [
        "facile",
        "moyen",
        "difficile",
        "légendaire"
      ]
    ],
    "kind": [
      "enum",
      "photo",
      [
        "photo",
        "video",
        "audio"
      ]
    ],
    "goal": [
      "text",
      "",
      1000
    ],
    "hint": [
      "text",
      "",
      1000
    ],
    "points": [
      "int",
      50,
      1,
      1000
    ],
    "minimum": [
      "int",
      1,
      1,
      5
    ]
  },
  "quests": {
    "code": [
      "text",
      "",
      64
    ],
    "title": [
      "text",
      "",
      150
    ],
    "destination": [
      "text",
      "",
      100
    ],
    "difficulty": [
      "enum",
      "facile",
      [
        "facile",
        "moyen",
        "difficile",
        "légendaire"
      ]
    ],
    "description": [
      "text",
      "",
      1000
    ],
    "enabled": [
      "bool",
      true
    ],
    "steps": [
      "array",
      [
        {
          "title": "Étape 1",
          "kind": "answer",
          "prompt": "",
          "answers": [
            "réponse"
          ],
          "hints": [],
          "secret": false,
          "latitude": null,
          "longitude": null,
          "radius": null
        }
      ]
    ]
  },
  "culture": {
    "code": [
      "text",
      "",
      64
    ],
    "title": [
      "text",
      "",
      150
    ],
    "city": [
      "text",
      "",
      100
    ],
    "state": [
      "text",
      "",
      100
    ],
    "universe": [
      "enum",
      "gta",
      [
        "gta",
        "twilight",
        "cinema",
        "hollywood"
      ]
    ],
    "relation": [
      "enum",
      "filming",
      [
        "filming",
        "setting",
        "heritage",
        "resemblance"
      ]
    ],
    "work": [
      "text",
      "",
      150
    ],
    "description": [
      "text",
      "",
      1000
    ],
    "photo_tip": [
      "text",
      "",
      1000
    ],
    "access_note": [
      "text",
      "",
      1000
    ],
    "source": [
      "url",
      "https://",
      2000
    ],
    "source2": [
      "nullableurl",
      null,
      2000
    ],
    "latitude": [
      "number",
      null,
      -90,
      90
    ],
    "longitude": [
      "number",
      null,
      -180,
      180
    ],
    "radius": [
      "nullableint",
      null,
      100,
      2000
    ],
    "enabled": [
      "bool",
      true
    ]
  },
  "quiz": {
    "code": [
      "text",
      "",
      64
    ],
    "category": [
      "enum",
      "geo",
      [
        "geo",
        "history",
        "road",
        "nature",
        "cinema",
        "daily",
        "dest"
      ]
    ],
    "difficulty": [
      "int",
      1,
      1,
      4
    ],
    "destination": [
      "text",
      "",
      100
    ],
    "prompt": [
      "text",
      "",
      600
    ],
    "options": [
      "array",
      [
        "A",
        "B",
        "C",
        "D"
      ]
    ],
    "correct": [
      "int",
      0,
      0,
      3
    ],
    "explanation": [
      "text",
      "",
      1000
    ],
    "source": [
      "url",
      "https://",
      2000
    ],
    "enabled": [
      "bool",
      true
    ]
  },
  "rewards": {
    "code": [
      "text",
      "",
      64
    ],
    "target": [
      "int",
      1,
      1,
      100000
    ]
  }
};
