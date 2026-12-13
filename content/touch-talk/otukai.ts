/**
 * タッチ＆トーク絵本「おつかい」— issue #155
 *
 * 挿絵（shelf.png）の中の商品をタッチすると、その商品が「ぽん」と浮き上がり、
 * 英単語を表示・読み上げる。正解（milk）をタッチすると読了になる。
 *
 * clip は「同じ画像から商品だけを切り抜く」ための clip-path の値（%）。
 * origin は pop アニメーションの拡大中心（%）。
 */
export const bookData = {
  id: "otukai",
  title: "おつかい",
  en: "The Errand",
  emoji: "🥛",
  summary: "おみせの たなから ぎゅうにゅうを さがして タッチしよう。",
  level: "pre-a1",
  pages: [
    {
      id: "page-1",
      imageUrl: "/books/otukai/shelf.png",
      audioUrl: "/audio/books/otukai/page-1.mp3",
      englishText: "Can you find the milk? Tap the milk!",
      japaneseText: "おみせの たなに ぎゅうにゅうが あるよ。ぎゅうにゅうを さがしてね。",
      prompt: "ぎゅうにゅうを タッチして！",
      targetId: "milk",
      objects: [
        { id: "juice", word: "Orange juice", clipTop: 21, clipRight: 69, clipBottom: 46, clipLeft: 18, originX: 24, originY: 38 },
        { id: "milk", word: "Milk", clipTop: 20, clipRight: 53, clipBottom: 46, clipLeft: 33, originX: 40, originY: 38 },
        { id: "jam", word: "Strawberry jam", clipTop: 28, clipRight: 36, clipBottom: 46, clipLeft: 51, originX: 58, originY: 42 },
        { id: "cereal", word: "Cereal", clipTop: 20, clipRight: 16, clipBottom: 46, clipLeft: 68, originX: 76, originY: 38 },
        { id: "apples", word: "Apples", clipTop: 56, clipRight: 68, clipBottom: 12, clipLeft: 15, originX: 23, originY: 72 },
        { id: "bread", word: "Bread", clipTop: 58, clipRight: 49, clipBottom: 12, clipLeft: 35, originX: 43, originY: 73 },
        { id: "bananas", word: "Bananas", clipTop: 55, clipRight: 30, clipBottom: 12, clipLeft: 52, originX: 61, originY: 72 },
        { id: "cheese", word: "Cheese", clipTop: 60, clipRight: 13, clipBottom: 12, clipLeft: 71, originX: 79, originY: 74 },
      ],
    },
  ],
} as const;
