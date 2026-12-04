/**
 * インタラクティブ絵本 — サンプルデータ
 *
 * テーマ: 魔法のレストランでの注文
 * レベル: CEFR A2 (英検3級・中学卒業レベル程度)
 * 構成: 1 プレイ = 5 ページ (選択肢で分岐、全 9 ノード / 2 エンディング)
 * キャラクター: Mia (女の子) と Puff (小さな緑の竜) — 全ページで同一の描写
 */

export const bookData = {
  id: "the-magic-spoon",
  title: "The Magic Spoon",
  emoji: "🥄",
  summary: "まほうのレストランで、ミアとパフが ごちそうを えらぶ おはなし。",
  level: "CEFR A2",
  startPageId: "page-1",
  pages: {
    "page-1": {
      id: "page-1",
      imageUrl: "/books/the-magic-spoon/page-1.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-1.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: Mia and Puff stand in front of a tiny restaurant at dusk; the building has a glowing golden sign (blank sign, no text) and a round wooden door. A friendly owl in a white apron holds the door open and bows. Warm light spills onto the street. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia finds a small restaurant with a golden sign. It says, \"The Magic Spoon.\" A friendly owl opens the door and says, \"Welcome! You may choose any table you like.\"",
      japaneseText:
        "ミアは金色の看板の小さなレストランを見つけます。看板には「魔法のスプーン」と書いてあります。ふくろうの店員がドアを開けて、「ようこそ！好きな席を選んでいいですよ」と言います。",
      vocabulary: [
        { word: "find", meaning: "見つける" },
        { word: "golden", meaning: "金色の" },
        { word: "choose", meaning: "選ぶ" },
      ],
      choices: [
        { label: "Sit by the window.", nextPageId: "page-2a" },
        { label: "Sit near the kitchen.", nextPageId: "page-2b" },
      ],
    },

    "page-2a": {
      id: "page-2a",
      imageUrl: "/books/the-magic-spoon/page-2a.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-2a.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: Mia sits at a small round table by a tall window; outside the window the moon is rising. A menu floats in the air in front of her and turns its pages by itself, glowing faintly. The owl waiter stands beside the table with a little notebook. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia sits by the window. The menu floats in the air and turns its pages by itself. \"What would you like to order?\" asks the owl.",
      japaneseText:
        "ミアは窓ぎわの席にすわります。メニューが空中にうかび、ひとりでにページをめくります。「何を注文しますか？」とふくろうがたずねます。",
      vocabulary: [
        { word: "float", meaning: "うかぶ" },
        { word: "order", meaning: "注文する" },
        { word: "menu", meaning: "メニュー" },
      ],
      choices: [
        { label: "I'd like the star soup, please.", nextPageId: "page-3a" },
        { label: "I'd like the moon cake, please.", nextPageId: "page-3b" },
      ],
    },

    "page-2b": {
      id: "page-2b",
      imageUrl: "/books/the-magic-spoon/page-2b.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-2b.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: Mia sits at a wooden table close to an open kitchen. A big friendly bear chef in a tall white hat sings with his eyes closed while three wooden spoons stir three pots by themselves; steam rises in curly shapes. Copper pans hang on the wall. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia sits near the kitchen. A big bear chef is singing, and the spoons are stirring the pots by themselves. \"Would you like to help me?\" he asks.",
      japaneseText:
        "ミアは厨房の近くにすわります。大きなくまのシェフが歌っていて、スプーンがひとりでに鍋をかきまぜています。「手伝ってくれるかい？」と聞きます。",
      vocabulary: [
        { word: "stir", meaning: "かきまぜる" },
        { word: "pot", meaning: "なべ" },
        { word: "help", meaning: "手伝う" },
      ],
      choices: [
        { label: "Yes, I'd love to help.", nextPageId: "page-3a" },
        { label: "No, thank you. I'll wait here.", nextPageId: "page-3b" },
      ],
    },

    "page-3a": {
      id: "page-3a",
      imageUrl: "/books/the-magic-spoon/page-3a.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-3a.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: a silver bowl of golden soup sits on the table, tiny glowing stars swimming and dancing inside it, warm steam curling upward. Puff sneezes and a single little spark floats in the air. Mia leans forward with wide, curious eyes. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "The star soup arrives in a silver bowl. Tiny stars are dancing in the soup, and they smell like warm honey. Puff sneezes, and a little spark flies into the air.",
      japaneseText:
        "星のスープが銀のボウルで運ばれてきます。小さな星がスープの中でおどり、あたたかいハチミツのようなにおいがします。パフがくしゃみをすると、小さな火花が空中に飛びました。",
      vocabulary: [
        { word: "arrive", meaning: "届く" },
        { word: "tiny", meaning: "とても小さな" },
        { word: "smell", meaning: "においがする" },
      ],
      choices: [
        { label: "Taste the soup carefully.", nextPageId: "page-4a" },
        { label: "Make a wish on the spark.", nextPageId: "page-4b" },
      ],
    },

    "page-3b": {
      id: "page-3b",
      imageUrl: "/books/the-magic-spoon/page-3b.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-3b.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: a silver plate lands softly on the table, holding a small round cake shaped like a crescent moon, glowing pale yellow. The bear chef in a tall white hat sets it down with a proud smile. Faint musical notes drift up from the cake as soft golden light. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "A silver plate lands softly on the table. On it is a small cake shaped like the moon. It is still warm, and it hums a quiet song.",
      japaneseText:
        "銀の皿がテーブルの上にそっと下りてきます。その上には、月の形をした小さなケーキ。まだあたたかく、小さな声で歌をうたっています。",
      vocabulary: [
        { word: "plate", meaning: "皿" },
        { word: "shape", meaning: "形" },
        { word: "hum", meaning: "低い声で歌う" },
      ],
      choices: [
        { label: "Cut the cake in half.", nextPageId: "page-4a" },
        { label: "Listen to the cake's song.", nextPageId: "page-4b" },
      ],
    },

    "page-4a": {
      id: "page-4a",
      imageUrl: "/books/the-magic-spoon/page-4a.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-4a.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: the whole restaurant turns golden; soft light fills the room and musical notes float in the air. Mia's chair lifts a few centimeters off the floor, and Mia holds her spoon with delighted surprise. Puff laughs with his mouth wide open. The owl and the bear chef watch with happy faces. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia takes one small bite. Suddenly the lights turn gold, and soft music fills the room. Her chair lifts off the floor, and Puff laughs out loud.",
      japaneseText:
        "ミアが小さくひとくち食べると、突然あかりが金色になり、やさしい音楽が部屋いっぱいに広がります。いすが床からうき上がり、パフは声を出して笑います。",
      vocabulary: [
        { word: "suddenly", meaning: "突然" },
        { word: "lift", meaning: "持ち上がる" },
        { word: "fill", meaning: "満たす" },
      ],
      choices: [
        { label: "Hold Puff's hand.", nextPageId: "page-5a" },
        { label: "Look under the table.", nextPageId: "page-5b" },
      ],
    },

    "page-4b": {
      id: "page-4b",
      imageUrl: "/books/the-magic-spoon/page-4b.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-4b.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: Mia closes her eyes with her hands together, making a wish. A little glowing spark circles around her three times, leaving a thin trail of light. The owl waiter stands nearby with folded wings and a warm smile. The room is dim and calm, lit only by the spark. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia closes her eyes and makes a wish. The little spark circles her three times, then writes a word in the air: \"Thank you.\" The owl smiles and claps its wings.",
      japaneseText:
        "ミアは目を閉じて願いごとをします。小さな火花がミアのまわりを三回まわり、空中に「ありがとう」と書きました。ふくろうはにっこりして羽をたたきます。",
      vocabulary: [
        { word: "wish", meaning: "願い" },
        { word: "circle", meaning: "回る" },
        { word: "clap", meaning: "たたく" },
      ],
      choices: [
        { label: "Ask what the word means.", nextPageId: "page-5a" },
        { label: "Smile and say thank you.", nextPageId: "page-5b" },
      ],
    },

    "page-5a": {
      id: "page-5a",
      imageUrl: "/books/the-magic-spoon/page-5a.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-5a.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: Mia and Puff float gently back down to the floor, holding hands. The owl waiter presents a tiny golden spoon on a small cushion. The bear chef waves from the kitchen door. The restaurant is warm and bright, filled with soft sparkles. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia holds Puff's hand, and they float gently back down. The owl brings a tiny golden spoon. \"You found the magic,\" it says. \"It was in your kind words.\"",
      japaneseText:
        "ミアがパフの手をにぎると、ふたりはゆっくりと床におります。ふくろうが小さな金色のスプーンを持ってきます。「あなたは魔法を見つけましたね。それは、あなたのやさしいことばの中にありました」と言います。",
      vocabulary: [
        { word: "gently", meaning: "やさしく" },
        { word: "kind", meaning: "やさしい" },
        { word: "word", meaning: "ことば" },
      ],
    },

    "page-5b": {
      id: "page-5b",
      imageUrl: "/books/the-magic-spoon/page-5b.webp",
      audioUrl: "/audio/books/the-magic-spoon/page-5b.mp3",
      imagePrompt:
        "Children's picture book illustration, soft watercolor with gentle paper texture, warm pastel colors, cozy magical atmosphere. Mia: a cheerful 7-year-old girl with shoulder-length wavy brown hair, round glasses, a yellow dress with a white collar, and red shoes. Puff: a small round green dragon with tiny wings and big friendly eyes, sitting on Mia's shoulder. Scene: Mia laughs and bows to the owl waiter at the restaurant door, holding a tiny golden spoon that glows softly. Puff sits on her shoulder, and musical notes trail from the spoon as they step out into the moonlit street. The bear chef waves goodbye from the window. No text, no letters, no words in the image. --ar 16:9",
      englishText:
        "Mia says thank you and laughs. The restaurant gives her one last gift: the little spoon hums a song all the way home. \"Come back soon,\" says the owl.",
      japaneseText:
        "ミアはお礼を言って笑います。レストランは最後の贈り物をくれました。小さなスプーンが家までずっと歌をうたいます。「また来てね」とふくろうが言います。",
      vocabulary: [
        { word: "gift", meaning: "贈り物" },
        { word: "last", meaning: "最後の" },
        { word: "come back", meaning: "戻ってくる" },
      ],
    },
  },
} as const;
