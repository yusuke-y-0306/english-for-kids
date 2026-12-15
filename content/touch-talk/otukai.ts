/**
 * タッチ＆トーク絵本「おつかい」— issue #155 / #158
 *
 * 背景の挿絵（おみせの たな）の上に、商品の画像（白い背景を透明にした PNG）を
 * 重ねる。商品をタッチすると **その画像だけ** が少し大きくなり、英単語を読み上げる。
 *
 * `left` / `top` / `width` / `height` は背景（1280 x 800）に対するパーセント。
 * 画像の縦横比は PNG の実寸と一致させること（引き伸ばさない）。
 */
export const bookData = {
  id: "otukai",
  title: "おつかい",
  en: "The Errand",
  emoji: "🛒",
  summary: "おみせの たなの たべものを タッチして、えいごの なまえを きいてみよう。",
  level: "pre-a1",
  pages: [
    {
      id: "page-1",
      backgroundUrl: "/books/otukai/shelf.jpg",
      audioUrl: "/audio/books/otukai/page-1.mp3",
      englishText: "Tap the food on the shelf!",
      japaneseText: "たなの たべものを タッチしてね。",
      prompt: "たなの たべものを タッチしてね！",
      objects: [
        {
          id: "jam",
          word: "Strawberry jam",
          imageUrl: "/books/otukai/items/jam.png",
          left: 25.76,
          top: 26.75,
          width: 5.62,
          height: 12.0,
        },
        {
          id: "cereal",
          word: "Cereal",
          imageUrl: "/books/otukai/items/cereal.png",
          left: 47.45,
          top: 26.75,
          width: 5.25,
          height: 12.0,
        },
        {
          id: "apples",
          word: "Apples",
          imageUrl: "/books/otukai/items/apples.png",
          left: 66.96,
          top: 26.75,
          width: 9.27,
          height: 12.0,
        },
        {
          id: "bread",
          word: "Bread",
          imageUrl: "/books/otukai/items/bread.png",
          left: 24.54,
          top: 59.25,
          width: 8.05,
          height: 10.75,
        },
        {
          id: "bananas",
          word: "Bananas",
          imageUrl: "/books/otukai/items/bananas.png",
          left: 46.61,
          top: 59.25,
          width: 6.94,
          height: 10.75,
        },
        {
          id: "cheese",
          word: "Cheese",
          imageUrl: "/books/otukai/items/cheese.png",
          left: 67.74,
          top: 59.25,
          width: 7.71,
          height: 10.75,
        },
      ],
    },
  ],
} as const;
