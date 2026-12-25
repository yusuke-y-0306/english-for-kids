/**
 * ミッション「ハンバーガーショップ」— issue #187
 *
 * ハンバーガー屋の店員になって、お客さんが注文した商品を 3 枚の絵カードから渡す。
 * ハンバーガーは具ちがいを `group: "burger"` にまとめ、注文されたときは
 * ハンバーガー同士から選ぶ。画面の構成は「おみせやさん」(#177) と同じ。
 * milk / orange juice の絵と音声は絵本「おつかい」のものを使う。
 */
export const missionData = {
  id: "hamburger",
  title: "ハンバーガーショップ",
  en: "Hamburger Shop",
  coverUrl: "/missions/hamburger/burger-cheese.webp",
  summary: "ちゅうもんの しょうひんを わたそう",
  backgroundUrl: "/missions/hamburger/burger-bg.webp",
  items: [
    {
      id: "burger",
      word: "Burger",
      ja: "ハンバーガー",
      imageUrl: "/missions/hamburger/burger.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/burger.mp3",
      vocab: { list: "starters" },
      group: "burger",
    },
    {
      id: "burger-cheese",
      word: "Burger with cheese",
      ja: "チーズバーガー",
      imageUrl: "/missions/hamburger/burger-cheese.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/burger-cheese.mp3",
      vocab: { list: "movers" },
      group: "burger",
    },
    {
      id: "burger-tomato",
      word: "Burger with tomato",
      ja: "トマトバーガー",
      imageUrl: "/missions/hamburger/burger-tomato.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/burger-tomato.mp3",
      vocab: { list: "starters" },
      group: "burger",
    },
    {
      id: "burger-egg",
      word: "Burger with egg",
      ja: "たまごバーガー",
      imageUrl: "/missions/hamburger/burger-egg.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/burger-egg.mp3",
      vocab: { list: "starters" },
      group: "burger",
    },
    {
      id: "fries",
      word: "Fries",
      ja: "フライドポテト",
      imageUrl: "/missions/hamburger/fries.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/fries.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "nuggets",
      word: "Chicken nuggets",
      ja: "チキンナゲット",
      imageUrl: "/missions/hamburger/nuggets.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/nuggets.mp3",
      vocab: { list: "exception", reason: "カタカナ語「ナゲット」(Cambridge の 3 段階のリストにない)" },
    },
    {
      id: "salad",
      word: "Salad",
      ja: "サラダ",
      imageUrl: "/missions/hamburger/salad.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/salad.mp3",
      vocab: { list: "movers" },
    },
    {
      id: "coffee",
      word: "Coffee",
      ja: "コーヒー",
      imageUrl: "/missions/hamburger/coffee.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/coffee.mp3",
      vocab: { list: "movers" },
    },
    {
      id: "ice-cream",
      word: "Ice cream",
      ja: "アイスクリーム",
      imageUrl: "/missions/hamburger/ice-cream.webp",
      wordAudioUrl: "/audio/missions/hamburger/words/ice-cream.mp3",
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
      targetId: "burger-cheese",
      english: "A burger with cheese, please.",
      audioUrl: "/audio/missions/hamburger/step-1.mp3",
    },
    {
      id: "step-2",
      targetId: "fries",
      english: "Can I have some fries, please?",
      audioUrl: "/audio/missions/hamburger/step-2.mp3",
    },
    {
      id: "step-3",
      targetId: "burger-tomato",
      english: "I'd like a burger with tomato, please.",
      audioUrl: "/audio/missions/hamburger/step-3.mp3",
    },
    {
      id: "step-4",
      targetId: "ice-cream",
      english: "Can I have an ice cream, please?",
      audioUrl: "/audio/missions/hamburger/step-4.mp3",
    },
  ],
  buddy: {
    intro: { text: "ハンバーガーやさんの おてつだい しよう！", audioUrl: "/audio/missions/hamburger/buddy-intro.mp3" },
    ask: { text: "どれ かな？", audioUrl: "/audio/missions/hamburger/buddy-ask.mp3" },
    correct: { text: "やったね！", audioUrl: "/audio/missions/hamburger/buddy-correct.mp3" },
    wrong: { text: "おしい！ こっちだよ", audioUrl: "/audio/missions/hamburger/buddy-wrong.mp3" },
    end: { text: "がんばったね！", audioUrl: "/audio/missions/hamburger/buddy-end.mp3" },
  },
} as const;
