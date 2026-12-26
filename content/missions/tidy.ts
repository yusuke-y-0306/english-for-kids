/**
 * ミッション「おへやの おかたづけ」— issue #189
 *
 * 頼まれた物を選ぶと、on / under / in の場所に片づく。4 問で片づけ終わり。
 * 画面の構成は「おみせやさん」(#177) が土台。専用の構成は #194。
 */
export const missionData = {
  id: "tidy",
  title: "おへやの おかたづけ",
  en: "Tidy Up",
  coverUrl: "/missions/tidy/doll.webp",
  summary: "ものを えらんで おへやを かたづけよう",
  backgroundUrl: "/missions/tidy/room-bg.webp",
  items: [
    {
      id: "book",
      word: "Book",
      ja: "ほん",
      imageUrl: "/missions/tidy/book.webp",
      wordAudioUrl: "/audio/missions/tidy/words/book.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "ball",
      word: "Ball",
      ja: "ボール",
      imageUrl: "/missions/tidy/ball.webp",
      wordAudioUrl: "/audio/missions/tidy/words/ball.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "shoes",
      word: "Shoes",
      ja: "くつ",
      imageUrl: "/missions/tidy/shoes.webp",
      wordAudioUrl: "/audio/missions/tidy/words/shoes.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "doll",
      word: "Doll",
      ja: "にんぎょう",
      imageUrl: "/missions/tidy/doll.webp",
      wordAudioUrl: "/audio/missions/tidy/words/doll.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "cup",
      word: "Cup",
      ja: "コップ",
      imageUrl: "/missions/tidy/cup.webp",
      wordAudioUrl: "/audio/missions/tidy/words/cup.mp3",
      vocab: { list: "movers" },
    },
    {
      id: "pencil",
      word: "Pencil",
      ja: "えんぴつ",
      imageUrl: "/missions/tidy/pencil.webp",
      wordAudioUrl: "/audio/missions/tidy/words/pencil.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "robot",
      word: "Robot",
      ja: "ロボット",
      imageUrl: "/missions/tidy/robot.webp",
      wordAudioUrl: "/audio/missions/tidy/words/robot.mp3",
      vocab: { list: "starters" },
    },
    {
      id: "kite",
      word: "Kite",
      ja: "たこ",
      imageUrl: "/missions/tidy/kite.webp",
      wordAudioUrl: "/audio/missions/tidy/words/kite.mp3",
      vocab: { list: "starters" },
    },
  ],
  steps: [
    {
      id: "step-1",
      targetId: "book",
      english: "Put the book on the desk.",
      audioUrl: "/audio/missions/tidy/step-1.mp3",
      place: { furnitureUrl: "/missions/tidy/desk.webp", position: "on", name: "つくえ" },
    },
    {
      id: "step-2",
      targetId: "ball",
      english: "Put the ball under the table.",
      audioUrl: "/audio/missions/tidy/step-2.mp3",
      place: { furnitureUrl: "/missions/tidy/table.webp", position: "under", name: "テーブル" },
    },
    {
      id: "step-3",
      targetId: "shoes",
      english: "Put the shoes under the bed.",
      audioUrl: "/audio/missions/tidy/step-3.mp3",
      place: { furnitureUrl: "/missions/tidy/bed.webp", position: "under", name: "ベッド" },
    },
    {
      id: "step-4",
      targetId: "doll",
      english: "Put the doll in the box.",
      audioUrl: "/audio/missions/tidy/step-4.mp3",
      place: { furnitureUrl: "/missions/tidy/box.webp", position: "in", name: "はこ" },
    },
  ],
  buddy: {
    intro: { text: "おへやを かたづけよう！", audioUrl: "/audio/missions/tidy/buddy-intro.mp3" },
    ask: { text: "どれ かな？", audioUrl: "/audio/missions/tidy/buddy-ask.mp3" },
    correct: { text: "やったね！", audioUrl: "/audio/missions/tidy/buddy-correct.mp3" },
    wrong: { text: "おしい！ こっちだよ", audioUrl: "/audio/missions/tidy/buddy-wrong.mp3" },
    end: { text: "ぴかぴかに なったね！", audioUrl: "/audio/missions/tidy/buddy-end.mp3" },
  },
} as const;
