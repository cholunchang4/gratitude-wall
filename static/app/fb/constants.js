// 由 rules/build_rules.py 從 rules/wall-constants.json 產生，請不要手動修改（改常數後重跑 build_rules.py）。
export const K = Object.freeze({
  "OWNER_EMAILS": [
    "cholun.chang@roche.com"
  ],
  "EVENTS": {
    "hw2026": {
      "start": 1792252800000,
      "end": 1793462399000,
      "target": 200
    },
    "midautumn2026": {
      "start": 1790179200000,
      "end": 1790783999999
    },
    "hw2026_epilogue": {
      "start": 1793462399001,
      "end": 1794067199999
    },
    "k1000": {
      "start": 1793635200000,
      "end": 1794239999999
    },
    "k1000_theme": {
      "start": 1793635200000,
      "end": 1798732799999
    },
    "sky2026": {
      "start": 1794240000000,
      "act2": 1794844800000,
      "act3": 1795449600000,
      "end": 1796054399999,
      "epilogue_end": 1796659199999,
      "twinkle_end": 1798732799999,
      "tiers": [
        25,
        50,
        85
      ],
      "per_author_cap": 10,
      "theme": "theme-starnight",
      "theme_tier": 2
    }
  },
  "LEVEL_STEPS": [
    [
      100,
      13
    ],
    [
      90,
      12
    ],
    [
      80,
      11
    ],
    [
      70,
      10
    ],
    [
      60,
      9
    ],
    [
      50,
      8
    ],
    [
      30,
      7
    ],
    [
      20,
      6
    ],
    [
      15,
      5
    ],
    [
      10,
      4
    ],
    [
      5,
      3
    ],
    [
      1,
      2
    ]
  ],
  "ADMIN_LEVEL": 99,
  "ADMIN_MAX_LENGTH": 2000,
  "UNLOCK_EXP": {
    "like": 1,
    "drag": 5,
    "themes_basic": 10,
    "multi_tag": 15,
    "image": 20,
    "anonymous": 30,
    "photo_badge": 50
  },
  "THEMES_FREE": [
    "theme-classic",
    "theme-sage",
    "theme-lemon"
  ],
  "THEMES_LV4": [
    "theme-midnight",
    "theme-wine",
    "theme-slate",
    "theme-lavender",
    "theme-matcha",
    "theme-terracotta",
    "theme-ice"
  ],
  "THEMES_REWARD": {
    "theme-neon": 60,
    "theme-holo": 70,
    "theme-gold": 80,
    "theme-cosmic": 90,
    "theme-ultimate": 100
  },
  "THEME_ADMIN": "theme-admin",
  "THEME_ADMIN_NEON": "theme-admin-neon",
  "THEME_HW": "theme-halloween",
  "THEME_MOON": "theme-moonlight",
  "THEME_K1000": "theme-k1000",
  "HW_MASKS": [
    "🎃 搗蛋南瓜",
    "🦇 迷路蝙蝠",
    "🧛 夜貓伯爵",
    "🧟 貪吃殭屍",
    "👻 搞怪幽靈",
    "🧙‍♀️ 熬夜女巫",
    "💀 骨感骷髏"
  ],
  "HW_REWARD_TIERS": [
    [
      200,
      null
    ],
    [
      150,
      60
    ],
    [
      100,
      30
    ]
  ],
  "QUOTA": {
    "daily": 10,
    "monthly": 30,
    "event_extra": 10,
    "window_days": 30
  },
  "POST_INTERVAL_MS": 3000,
  "LIMITS": {
    "_note": "T107（卓倫 2026-11-09：英文以單字計）：留言與資料卡的上限是「字」（中日韓每字 1、英文或數字每個單字 1、emoji 1、空白標點不算），由前台 fb/logic.js countWords 檢查；Firebase 規則數不了單字，所以規則只檢查字元數（JavaScript .length）≤ 上限 × char_factor 的寬鬆安全網（20→160、50→400、200→1600、1000→8000、管理員 2000→16000；資料卡 50→400、40→320）。取捨：改過前台、直接寫資料庫的人最多可以寫到 ×8 的字元數（例如 Lv.1 寫 160 個中文字），只影響自己的卡；text_store_max＝管理員上限 × char_factor（含 trash 的 x）。",
    "char_factor": 8,
    "text_store_max": 16000,
    "receiver_max": 500,
    "name_max": 100,
    "info_max": 200,
    "mask_max": 40,
    "photo_data_url_max": 2100000,
    "reason_max": 200,
    "pref_value_max": 40,
    "main_title_max": 60,
    "sub_title_max": 200,
    "app_version_max": 20
  },
  "PREF_KEYS": [
    "onboarding_seen",
    "hw2026_story_seen",
    "level_celebrated",
    "hw2026_reveal_seen",
    "hw2026_roster_seen",
    "lb_hidden",
    "pc_pool",
    "fx_static",
    "tpl_seen",
    "tpl_tip",
    "nd_log",
    "sn",
    "snc"
  ],
  "PHOTO_PREFIXES": [
    "data:image/webp;base64,",
    "data:image/jpeg;base64,",
    "data:image/png;base64,",
    "data:image/gif;base64,"
  ],
  "PROFILE": {
    "fields": [
      "care",
      "proud",
      "motiv",
      "power",
      "contrib",
      "learn",
      "stress"
    ],
    "work_fields": [
      "ok",
      "no"
    ],
    "field_max": 50,
    "work_max": 40,
    "avatar_prefix": "data:image/jpeg;base64,",
    "avatar_small_px": 64,
    "avatar_large_px": 192,
    "avatar_small_max": 16000,
    "avatar_large_max": 60000
  },
  "BANK": {
    "currency_key": "lp",
    "start": 1796054400000,
    "start_profile": 1794240000000,
    "first_card_for_all": false,
    "wallet_cap": 2000,
    "amounts": {
      "write": 5,
      "daily": 5,
      "new": 10,
      "reunion": 5,
      "first": 20,
      "rcv": 3,
      "pcw": 5,
      "pcr": 5,
      "open": 50,
      "k1000": 30,
      "retro_per_card": 5,
      "pc_cell": 5,
      "pc_done": 25
    },
    "limits": {
      "min_chars": 15,
      "star_min_chars": 10,
      "same_target_window_days": 30,
      "same_target_max": 2,
      "reunion_days": 90,
      "new_reunion_per_week": 5,
      "rcv_per_week": 5,
      "star_per_month": 10,
      "retro_max": 50,
      "dup_history": 5,
      "pc_min_chars": 6,
      "pc_done_cells": 5,
      "admin_amount_max": 1000,
      "admin_batch_max": 50,
      "admin_note_max": 60,
      "admin_ledger_max": 500
    },
    "pc_reward_fields": [
      "care",
      "proud",
      "motiv",
      "power",
      "contrib",
      "learn",
      "work"
    ],
    "events": {
      "ev26": {
        "start": 1794240000000,
        "end": 1796054399999,
        "cap": 150,
        "day_cap": 70,
        "acts": {
          "1": 1794240000000,
          "2": 1794844800000,
          "3": 1795449600000
        },
        "epilogue_end": "2026-12-07T23:59:59.999+08:00",
        "twinkle_end": "2026-12-31T23:59:59.999+08:00",
        "codes": {
          "pick": {
            "a": 15,
            "check": "lantern",
            "open": 1794240000000
          },
          "link": {
            "a": 15,
            "check": "star",
            "src": [
              "pc",
              "pc0"
            ],
            "open": 1794844800000
          },
          "lab": {
            "a": 15,
            "check": "card",
            "src": [
              "pc"
            ],
            "open": 1795449600000
          },
          "all3": {
            "a": 25,
            "check": "all",
            "need": [
              "pick",
              "link",
              "lab"
            ],
            "open": 1795449600000
          },
          "t1": {
            "a": 10,
            "check": "tier",
            "n": 1,
            "open": 1796054400000,
            "claim_end": 1801411199999,
            "no_day_cap": true
          },
          "t2": {
            "a": 15,
            "check": "tier",
            "n": 2,
            "open": 1796054400000,
            "claim_end": 1801411199999,
            "no_day_cap": true
          },
          "t3": {
            "a": 25,
            "check": "tier",
            "n": 3,
            "open": 1796054400000,
            "claim_end": 1801411199999,
            "no_day_cap": true
          }
        },
        "stars": {
          "tiers": [
            25,
            50,
            85
          ],
          "per_author": 10,
          "src": [
            "pc",
            "pc0"
          ],
          "theme": "theme-starnight",
          "theme_tier": 2
        },
        "pool": {
          "themes": [
            "care",
            "proud",
            "motiv",
            "power",
            "contrib",
            "work"
          ],
          "size": 6,
          "min": 3,
          "per_day": 200
        }
      },
      "ny27": {
        "start": 1798732800000,
        "end": 1799596799999,
        "cap": 0,
        "day_cap": 0,
        "codes": {
          "gift": {
            "a": 0,
            "check": "none",
            "give": "fx_dawn27",
            "log": true
          },
          "together": {
            "a": 0,
            "check": "mark",
            "path": "ny27p",
            "from": 1798732770000,
            "to": 1798732860000,
            "give": "bd_together27",
            "log": true,
            "auto_after": "gift"
          }
        },
        "first": {
          "year": 2027,
          "field": "fy",
          "lock": "fyl",
          "modes": [
            "named"
          ]
        },
        "items": {
          "fx_dawn27": {
            "n": "初光",
            "g": "fx_dawn27",
            "ty": "fx",
            "k": "pack",
            "c": 3,
            "p": 1,
            "on": false,
            "fx": "dawn",
            "x": 1801411199999,
            "xg": 14
          },
          "bd_together27": {
            "n": "2027 一起跨年",
            "g": "bd_together27",
            "ty": "badge",
            "k": "perm",
            "p": 1,
            "on": false
          }
        }
      }
    },
    "fx": {
      "free": {
        "fx_frost": {
          "start": 1796054400000,
          "end": 1803830399999
        }
      },
      "per_day": 1,
      "per_week": 4,
      "window_days": 7
    },
    "shop_themes": {
      "theme-lamp": "tpl_lamp",
      "theme-snowlantern": "tpl_snow"
    },
    "shop": {
      "openAt": 1796054400000,
      "previewAt": 1795536000000,
      "types": {
        "fx": {
          "k": [
            "pack"
          ],
          "pre": "fx_"
        },
        "tpl": {
          "k": [
            "perm",
            "rent",
            "pack"
          ],
          "pre": "tpl_"
        },
        "bg": {
          "k": [
            "perm",
            "rent"
          ],
          "pre": "bg_",
          "slot": "bg"
        },
        "badge": {
          "k": [
            "rent",
            "perm"
          ],
          "pre": "bd_",
          "slot": "bd"
        },
        "halo": {
          "k": [
            "perm"
          ],
          "pre": "halo_",
          "slot": "ha"
        },
        "title": {
          "k": [
            "perm"
          ],
          "pre": "ttl_",
          "slot": "tt"
        },
        "seal": {
          "k": [
            "perm"
          ],
          "pre": "st_"
        },
        "idea": {
          "k": [
            "perm"
          ],
          "pre": ""
        },
        "gift": {
          "k": [
            "pack"
          ],
          "pre": "gf_"
        }
      },
      "equip": {
        "bd": "bd_",
        "ha": "halo_",
        "bg": "bg_",
        "tt": "ttl_"
      },
      "shelves": [
        "try",
        "home",
        "season"
      ],
      "max_price": 2000,
      "max_rent_days": 90,
      "max_pack": 20,
      "max_stock": 100000,
      "max_lim": 1000,
      "title_variants": 10,
      "name_max": 40,
      "note_max": 80,
      "story_max": 200,
      "give_batch_max": 50
    },
    "game": {
      "start": 4102329600000,
      "start_placeholder": true,
      "amounts": {
        "g_day": 8,
        "g_cup": 20,
        "g_ch1": 10,
        "g_ch": {
          "win": 3,
          "tie": 4,
          "loss": 3
        },
        "g_win": 3,
        "g_rv": 2,
        "g_wk": 2,
        "g_lamp": 10,
        "g_ty": 3,
        "g_warm": 5
      },
      "limits": {
        "ch_day": 2,
        "ch_week": 5,
        "ch_month": 12,
        "pair_7d": 1,
        "pair_30d": 2,
        "win_month": 4,
        "win_pair_days": 30,
        "win_min_clean": 2,
        "rookie_matches": 3,
        "rookie_days": 14,
        "rv_month": 4,
        "wk_week": 1,
        "month_recurring": 66,
        "day_total": 70,
        "ty_month": 4,
        "ty_workdays": 3
      },
      "fsl": {
        "game_instance": "empowerment-game-ad184",
        "parts_re": "^(?:engineer|driver)_(d[1-5]_(?:lesson|race|monday|day))$",
        "cup_event": "cup",
        "game_event_re": "^g_([a-z0-9]{1,20})$",
        "score_max": 21,
        "progress": {
          "min_players": 20,
          "min_x": 20,
          "x_step": 5,
          "min_with": 5,
          "quick_day_ms": 180000
        },
        "duel": {
          "n": 5,
          "w_clean": 20,
          "gap_s": 2.0,
          "gap_r": 0.2,
          "min_human_s": 1.0,
          "big_x": 1.15,
          "calm_max_s": 90,
          "kind_max": 3,
          "two_opt_max": 1,
          "window_workdays": 3,
          "open_max": 3,
          "invite_pair_days": 7,
          "invite_pair_max": 1,
          "pair_day": 5,
          "inbox_max": 10,
          "review_h": 48,
          "void_fast": 3,
          "busy_ms": 1800000
        },
        "modes": {
          "A": {
            "tags": [
              "read",
              "rule"
            ]
          },
          "B1": {
            "tags": [
              "rule"
            ]
          },
          "B2": {},
          "C": {
            "tags": [
              "read",
              "rule"
            ]
          }
        },
        "skill": {
          "rounds": 3,
          "min_ms": 15000,
          "games": [
            "pit",
            "early",
            "spot",
            "wing",
            "sweep"
          ]
        },
        "board": {
          "min_members": 20,
          "win_month_cap": 12,
          "win_batch_min": 5,
          "lamp_pair_month": 2,
          "boards": [
            "prog",
            "gain",
            "pal",
            "lamp",
            "win"
          ],
          "week_win_cap": 5,
          "week_keep": 2
        },
        "retention": {
          "challenge_days": 90,
          "run_keep_days": 14
        },
        "lamp": {
          "th": [
            150,
            450,
            900,
            1500,
            2400
          ],
          "season": "s1",
          "reward_batch": 50
        },
        "wk": {
          "no_repeat_weeks": 4,
          "max_consecutive": 2,
          "keep_days": 14,
          "recent_days": 14
        },
        "online": {
          "stale_min": 10,
          "gap_ms": 2000
        },
        "note": {
          "codes": [
            "n1",
            "n2",
            "n3",
            "n4",
            "n5",
            "n6",
            "n7",
            "n8"
          ],
          "with_turn": [
            "n3",
            "n8"
          ],
          "not_winner": [
            "n5",
            "n7"
          ],
          "coop_only": [
            "n6"
          ],
          "need_review": [
            "n4"
          ],
          "workdays": 3,
          "keep_days": 14
        },
        "kudo": {
          "day_max": 30,
          "feed_h": 24,
          "plate_days": 14,
          "keep_days": 14
        },
        "stickers": [
          "first",
          "pal5",
          "pal10",
          "pal20",
          "pacer",
          "asker",
          "wk4",
          "lamp"
        ],
        "sticker_show_max": 3,
        "avail": {
          "board_max": 3,
          "wd": 3,
          "vias": [
            "avail",
            "lounge",
            "card"
          ]
        },
        "card": {
          "warm": 5,
          "recent": 20,
          "pair_month": 3,
          "min_clean": 2
        },
        "honor": {
          "cb": [
            30,
            100,
            250
          ],
          "streak_min": 3,
          "streak_feed": [
            3,
            5,
            10
          ]
        },
        "holidays": [
          "2026-12-25",
          "2027-01-01",
          "2027-02-04",
          "2027-02-05",
          "2027-02-08",
          "2027-02-09",
          "2027-02-10",
          "2027-03-01",
          "2027-04-05",
          "2027-04-06",
          "2027-04-30",
          "2027-06-09",
          "2027-09-15",
          "2027-09-28",
          "2027-10-11",
          "2027-10-25",
          "2027-12-24",
          "2027-12-31"
        ]
      }
    },
    "labels": {
      "currency": "光點",
      "wallet": "光瓶",
      "shop": "拾光小舖",
      "fx": {
        "fx_frost": "冬夜小燈"
      },
      "reasons": {
        "write": "寫了一張感謝卡",
        "daily": "今天的第一張",
        "new": "第一次寫給這位同事",
        "reunion": "好久不見，又寫給他了",
        "first": "你的第一張感謝卡",
        "rcv": "收到一張感謝卡",
        "pcw": "你從說明書寫了一張星光卡",
        "pcr": "有人讀了你的說明書，送來一點光",
        "open": "小螢的見面禮",
        "k1000": "千光禮：一千道光的紀念",
        "retro": "小螢找到你以前寫的卡",
        "pc_cell": "你的說明書多了一頁光",
        "pc_done": "說明書裝訂完成",
        "ev": "活動的光點",
        "ev26.pick": "天燈座亮了",
        "ev26.link": "連星座亮了",
        "ev26.lab": "實驗座亮了",
        "ev26.all3": "你的星座完成了",
        "ev26.t1": "全公司點亮「初星」",
        "ev26.t2": "全公司點亮「繁星」",
        "ev26.t3": "全公司點亮「銀河傳說」",
        "ny27.gift": "小螢的新年禮物",
        "ny27.together": "2027 一起跨年",
        "admin": "補發的光點",
        "buy": "換了東西",
        "refund": "退回的光點",
        "give": "補發的東西",
        "x_del": "這張卡的光收回了",
        "x_adm": "這筆光點收回了",
        "g_day": "季前測試第 N 天跑完了",
        "g_cup": "曙光盃衝線了",
        "g_ch1": "第一場車隊對練",
        "g_ch": "陪同事跑了一場車隊對練",
        "g_win": "這一圈先過線",
        "g_rv": "對練後回去翻了一下",
        "g_wk": "跑完這週的彎",
        "g_lamp": "賽道燈全亮了",
        "g_ty": "賽後寫了感謝卡給對手",
        "g_warm": "車隊卡暖胎完成"
      }
    }
  },
  "YP26": {
    "start": 1794412800000,
    "end": 1796054399999,
    "cap": 6,
    "show_until": 1797091199999,
    "rate_per_min": 60,
    "party": 1796918400000
  },
  "YEAR_TITLES": {
    "catalog": [
      {
        "k": "king",
        "en": "Crown of Gratitude",
        "n": "感謝之王",
        "award": "感謝之王",
        "tier": 2
      },
      {
        "k": "collector",
        "en": "Heart of the Milky Way",
        "n": "星河之心",
        "award": "感謝收藏家",
        "tier": 2
      }
    ],
    "name_max": 12,
    "note_max": 100,
    "perks": {
      "king": {
        "theme": "theme-yt-king",
        "fx": "fx_yt_king"
      },
      "collector": {
        "theme": "theme-yt-collector",
        "fx": "fx_yt_collector"
      }
    }
  }
});
