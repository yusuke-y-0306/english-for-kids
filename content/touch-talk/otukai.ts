/**
 * タッチ＆トーク絵本「おつかい」— issue #155 / #158
 *
 * 背景の挿絵（おみせの たな）の上に、商品の画像（白い背景を透明にした PNG）を
 * 重ねる。どの商品もタッチできて、タッチすると **その画像だけ** が少し大きくなり、
 * 英単語を読み上げる。正解（targetId）をタッチすると物語が進む（1 本道）。
 *
 * `left` / `top` / `width` / `height` は背景（1280 x 800）に対するパーセント。
 * 画像の縦横比は PNG の実寸と一致させること（引き伸ばさない）。
 * 上段 = orange-juice / milk / jam / cereal、下段 = apples / bread / bananas / cheese。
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
      englishText: "Can you find the milk? Tap the milk!",
      japaneseText: "ぎゅうにゅうを さがして タッチしてね。",
      prompt: "ぎゅうにゅうを タッチしてね！",
      targetId: "milk",
      objects: [
        {
          id: "orange-juice",
          word: "Orange juice",
          imageUrl: "/books/otukai/items/orange-juice.png",
          left: 24.09,
          top: 17.5,
          width: 5.94,
          height: 21.25,
        },
        {
          id: "milk",
          word: "Milk",
          imageUrl: "/books/otukai/items/milk.png",
          left: 36.3,
          top: 17.5,
          width: 7.97,
          height: 21.25,
        },
        {
          id: "jam",
          word: "Strawberry jam",
          imageUrl: "/books/otukai/items/jam.png",
          left: 50.54,
          top: 17.5,
          width: 9.96,
          height: 21.25,
        },
        {
          id: "cereal",
          word: "Cereal",
          imageUrl: "/books/otukai/items/cereal.png",
          left: 66.77,
          top: 17.5,
          width: 9.3,
          height: 21.25,
        },
        {
          id: "apples",
          word: "Apples",
          imageUrl: "/books/otukai/items/apples.png",
          left: 19.91,
          top: 51.25,
          width: 14.48,
          height: 18.75,
        },
        {
          id: "bread",
          word: "Bread",
          imageUrl: "/books/otukai/items/bread.png",
          left: 36.48,
          top: 51.25,
          width: 14.04,
          height: 18.75,
        },
        {
          id: "bananas",
          word: "Bananas",
          imageUrl: "/books/otukai/items/bananas.png",
          left: 52.62,
          top: 51.25,
          width: 12.1,
          height: 18.75,
        },
        {
          id: "cheese",
          word: "Cheese",
          imageUrl: "/books/otukai/items/cheese.png",
          left: 66.81,
          top: 51.25,
          width: 13.44,
          height: 18.75,
        },
      ],
    },
  ],
} as const;
