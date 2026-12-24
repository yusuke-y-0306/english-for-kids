/**
 * ミッション「ハンバーガーショップ」— issue #187
 *
 * お客さんが頼んだ具材を 3 枚の絵カードから渡し、4 問でハンバーガーができる。
 * 画面の構成は「おみせやさん」(#177) と同じ。具材を積み重ねる見せ方は #192。
 * tomato / onion / eggs の絵と音声はレストラン、cheese / milk は絵本「おつかい」のものを使う。
 */
export const missionData = {
  id: "hamburger",
  title: "ハンバーガーショップ",
  en: "Hamburger Shop",
  coverUrl: "/missions/hamburger/burger.webp",
  summary: "ぐざいを わたして ハンバーガーを つくろう",
  backgroundUrl: "/missions/hamburger/burger-bg.webp",
  dish: {
    resultUrl: "/missions/hamburger/burger.webp",
    name: "ハンバーガー",
  },
  items: [
    {
      id: "bread",
      word: "Bread",
      ja: "パン",
      imageUrl: "/missions/hamburger/bun.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/bread.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "meat",
      word: "Meat",
      ja: "おにく",
      imageUrl: "/missions/hamburger/patty.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/meat.mp3",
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
      id: "lettuce",
      word: "Lettuce",
      ja: "レタス",
      imageUrl: "/missions/hamburger/lettuce.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/lettuce.mp3",
      vocab: { list: "exception", reason: "カタカナ語「レタス」(Cambridge の 3 段階のリストにない)" },
    },
    {
      id: "tomato",
      word: "Tomato",
      ja: "トマト",
      imageUrl: "/missions/restaurant/tomato.webp",
      wordAudioUrl: "/audio/missions/restaurant/words/tomato.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "onion",
      word: "Onion",
      ja: "たまねぎ",
      imageUrl: "/missions/restaurant/onion.webp",
      wordAudioUrl: "/audio/missions/restaurant/words/onion.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "eggs",
      word: "Eggs",
      ja: "たまご",
      imageUrl: "/missions/restaurant/egg.webp",
      wordAudioUrl: "/audio/missions/restaurant/words/eggs.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "milk",
      word: "Milk",
      ja: "ぎゅうにゅう",
      imageUrl: "/books/otukai/items/milk.png",
      wordAudioUrl: "/audio/books/otukai/words/milk.mp3",
      vocab: { list: "starters" },
    },
  ],
  steps: [
    {
      id: "step-1",
      targetId: "bread",
      english: "Can I have some bread, please?",
      audioUrl: "/audio/missions/hamburger/step-1.mp3",
    },
    {
      id: "step-2",
      targetId: "meat",
      english: "I'd like some meat, please.",
      audioUrl: "/audio/missions/hamburger/step-2.mp3",
    },
    {
      id: "step-3",
      targetId: "cheese",
      english: "Can I have some cheese, please?",
      audioUrl: "/audio/missions/hamburger/step-3.mp3",
    },
    {
      id: "step-4",
      targetId: "lettuce",
      english: "I'd like some lettuce, please.",
      audioUrl: "/audio/missions/hamburger/step-4.mp3",
    },
  ],
  buddy: {
    intro: { text: "ハンバーガーを つくる おてつだい しよう！", audioUrl: "/audio/missions/hamburger/buddy-intro.mp3" },
    ask: { text: "どれ かな？", audioUrl: "/audio/missions/hamburger/buddy-ask.mp3" },
    correct: { text: "やったね！", audioUrl: "/audio/missions/hamburger/buddy-correct.mp3" },
    wrong: { text: "おしい！ こっちだよ", audioUrl: "/audio/missions/hamburger/buddy-wrong.mp3" },
    end: { text: "ハンバーガーの できあがり！", audioUrl: "/audio/missions/hamburger/buddy-end.mp3" },
  },
} as const;
