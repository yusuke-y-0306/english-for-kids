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
 * 上段の棚の面は y≈316〜380、下段は y≈565〜640 なので、画像の下端（top + height）が
 * 棚の上面に乗る位置（上段 45.1% / 下段 77.4%）に合わせてある。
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
          left: 21.32,
          top: 19.62,
          width: 7.12,
          height: 25.5,
        },
        {
          id: "milk",
          word: "Milk",
          imageUrl: "/books/otukai/items/milk.png",
          left: 34.3,
          top: 19.62,
          width: 9.56,
          height: 25.5,
        },
        {
          id: "jam",
          word: "Strawberry jam",
          imageUrl: "/books/otukai/items/jam.png",
          left: 49.71,
          top: 19.62,
          width: 11.95,
          height: 25.5,
        },
        {
          id: "cereal",
          word: "Cereal",
          imageUrl: "/books/otukai/items/cereal.png",
          left: 67.52,
          top: 19.62,
          width: 11.16,
          height: 25.5,
        },
        {
          id: "apples",
          word: "Apples",
          imageUrl: "/books/otukai/items/apples.png",
          left: 16.31,
          top: 54.88,
          width: 17.37,
          height: 22.5,
        },
        {
          id: "bread",
          word: "Bread",
          imageUrl: "/books/otukai/items/bread.png",
          left: 34.52,
          top: 54.88,
          width: 16.85,
          height: 22.5,
        },
        {
          id: "bananas",
          word: "Bananas",
          imageUrl: "/books/otukai/items/bananas.png",
          left: 52.21,
          top: 54.88,
          width: 14.52,
          height: 22.5,
        },
        {
          id: "cheese",
          word: "Cheese",
          imageUrl: "/books/otukai/items/cheese.png",
          left: 67.56,
          top: 54.88,
          width: 16.13,
          height: 22.5,
        },
      ],
    },
  ],
} as const;
