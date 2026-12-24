/**
 * ミッション「レストラン」— issue #186
 *
 * コックのウサギに頼まれた材料を 3 枚の絵カードから渡すと、なべにたまっていき、
 * 4 問でカレーができる。画面の構成は「おみせやさん」(#177) と同じ。
 * 選択肢の単語はすべて Cambridge Pre A1 Starters (単数形で照合)。
 * 牛乳とバナナは絵本「おつかい」の絵と音声を使う。
 */
export const missionData = {
  id: "restaurant",
  title: "レストラン",
  en: "At the Restaurant",
  coverUrl: "/missions/restaurant/curry.webp",
  summary: "ざいりょうを わたして カレーを つくろう",
  backgroundUrl: "/missions/restaurant/kitchen-bg.webp",
  dish: {
    potUrl: "/missions/restaurant/pot.webp",
    resultUrl: "/missions/restaurant/curry.webp",
    name: "カレー",
  },
  items: [
    {
      id: "potatoes",
      word: "Potatoes",
      ja: "じゃがいも",
      imageUrl: "/missions/restaurant/potato.webp",
      wordAudioUrl: "/audio/missions/restaurant/words/potatoes.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "carrot",
      word: "Carrot",
      ja: "にんじん",
      imageUrl: "/missions/restaurant/carrot.webp",
      wordAudioUrl: "/audio/missions/restaurant/words/carrot.mp3",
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
      id: "meat",
      word: "Meat",
      ja: "おにく",
      imageUrl: "/missions/restaurant/meat.webp",
      wordAudioUrl: "/audio/missions/restaurant/words/meat.mp3",
      vocab: { list: "starters" },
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
    {
      id: "bananas",
      word: "Bananas",
      ja: "バナナ",
      imageUrl: "/books/otukai/items/bananas.png",
      wordAudioUrl: "/audio/books/otukai/words/bananas.mp3",
      vocab: { list: "starters" },
    },
  ],
  steps: [
    {
      id: "step-1",
      targetId: "potatoes",
      english: "I need some potatoes, please.",
      audioUrl: "/audio/missions/restaurant/step-1.mp3",
    },
    {
      id: "step-2",
      targetId: "carrot",
      english: "Can I have a carrot, please?",
      audioUrl: "/audio/missions/restaurant/step-2.mp3",
    },
    {
      id: "step-3",
      targetId: "onion",
      english: "I need an onion, please.",
      audioUrl: "/audio/missions/restaurant/step-3.mp3",
    },
    {
      id: "step-4",
      targetId: "meat",
      english: "Can I have some meat, please?",
      audioUrl: "/audio/missions/restaurant/step-4.mp3",
    },
  ],
  buddy: {
    intro: { text: "カレーを つくる おてつだい しよう！", audioUrl: "/audio/missions/restaurant/buddy-intro.mp3" },
    ask: { text: "どれ かな？", audioUrl: "/audio/missions/restaurant/buddy-ask.mp3" },
    correct: { text: "やったね！", audioUrl: "/audio/missions/restaurant/buddy-correct.mp3" },
    wrong: { text: "おしい！ こっちだよ", audioUrl: "/audio/missions/restaurant/buddy-wrong.mp3" },
    end: { text: "カレーの できあがり！", audioUrl: "/audio/missions/restaurant/buddy-end.mp3" },
  },
} as const;
