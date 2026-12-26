/**
 * ミッション「おみせやさん」— issue #177
 *
 * お店のたなの 8 つのしなものから、お客さんが たのんだものを 3 枚の絵カードから選ぶ。
 * 絵と単語の音声は、タッチ＆トーク「おつかい」(`content/touch-talk/otukai.ts`) のものを使う。
 * お客さんのセリフと、バディの一言の音声は `npm run missions:generate` で作る。
 */
export const missionData = {
  id: "otukai",
  title: "おみせやさん",
  en: "At the Shop",
  coverUrl: "/books/otukai/items/shopkeeper.png",
  summary: "おきゃくさんの ちゅうもんを きこう",
  backgroundUrl: "/missions/otukai/shop-bg.webp",
  items: [
    {
      id: "milk",
      word: "Milk",
      ja: "ぎゅうにゅう",
      imageUrl: "/books/otukai/items/milk.png",
      wordAudioUrl: "/audio/books/otukai/words/milk.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "bread",
      word: "Bread",
      ja: "パン",
      imageUrl: "/books/otukai/items/bread.png",
      wordAudioUrl: "/audio/books/otukai/words/bread.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "apples",
      word: "Apples",
      ja: "りんご",
      imageUrl: "/books/otukai/items/apples.png",
      wordAudioUrl: "/audio/books/otukai/words/apples.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "bananas",
      word: "Bananas",
      ja: "バナナ",
      imageUrl: "/books/otukai/items/bananas.png",
      wordAudioUrl: "/audio/books/otukai/words/bananas.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "cheese",
      word: "Cheese",
      ja: "チーズ",
      imageUrl: "/books/otukai/items/cheese.png",
      wordAudioUrl: "/audio/books/otukai/words/cheese.mp3",
      vocab: { list: "movers" },
    },
    {
      id: "cereal",
      word: "Cereal",
      ja: "シリアル",
      imageUrl: "/books/otukai/items/cereal.png",
      wordAudioUrl: "/audio/books/otukai/words/cereal.mp3",
      vocab: { list: "exception", reason: "カタカナ語「シリアル」(Flyers)" },
    },
    {
      id: "jam",
      word: "Strawberry jam",
      ja: "いちごジャム",
      imageUrl: "/books/otukai/items/jam.png",
      wordAudioUrl: "/audio/books/otukai/words/jam.mp3",
      vocab: { list: "exception", reason: "カタカナ語「ジャム」「ストロベリー」(Flyers)" },
    },
    {
      id: "orange-juice",
      word: "Orange juice",
      ja: "オレンジジュース",
      imageUrl: "/books/otukai/items/orange-juice.png",
      wordAudioUrl: "/audio/books/otukai/words/orange-juice.mp3",
      vocab: { list: "starters" },
    },
  ],
  steps: [
    {
      id: "step-1",
      targetId: "milk",
      english: "I'd like some milk, please.",
      audioUrl: "/audio/missions/otukai/step-1.mp3",
    },
    {
      id: "step-2",
      targetId: "bread",
      english: "Can I have some bread, please?",
      audioUrl: "/audio/missions/otukai/step-2.mp3",
    },
    {
      id: "step-3",
      targetId: "apples",
      english: "I'd like some apples, please.",
      audioUrl: "/audio/missions/otukai/step-3.mp3",
    },
    {
      id: "step-4",
      targetId: "bananas",
      english: "Can I have some bananas, please?",
      audioUrl: "/audio/missions/otukai/step-4.mp3",
    },
  ],
  buddy: {
    intro: { text: "おみせの おてつだい しよう！", audioUrl: "/audio/missions/otukai/buddy-intro.mp3" },
    ask: { text: "どれ かな？", audioUrl: "/audio/missions/otukai/buddy-ask.mp3" },
    correct: { text: "やったね！", audioUrl: "/audio/missions/otukai/buddy-correct.mp3" },
    wrong: { text: "おしい！ こっちだよ", audioUrl: "/audio/missions/otukai/buddy-wrong.mp3" },
    end: { text: "がんばったね！", audioUrl: "/audio/missions/otukai/buddy-end.mp3" },
  },
} as const;
