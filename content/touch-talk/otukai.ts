/**
 * タッチ＆トーク絵本「おつかい」— issue #155
 *
 * 各ページ、絵の中の正解オブジェクト（targetId）をタッチすると話が進む。
 * 挿絵は「背景（background）＋オブジェクト（shape・座標）」の組み合わせで、
 * 画面側が SVG として描く（画像ファイルは持たない）。
 */
export const bookData = {
  id: "otukai",
  title: "おつかい",
  en: "The Errand",
  emoji: "🥛",
  summary: "バディが おみせまで ぎゅうにゅうを かいものに いく おはなし。",
  level: "pre-a1",
  pages: [
    {
      id: "page-1",
      audioUrl: "/audio/books/otukai/page-1.mp3",
      englishText: "Mom says, \"We need milk. Please go to the shop.\"",
      japaneseText: "ママが「ぎゅうにゅうを かってきて」と いいます。",
      prompt: "ドアを さわって、でかけよう！",
      targetId: "door",
      background: "room",
      objects: [
        { id: "buddy", shape: "buddy", x: 240, y: 300 },
        { id: "door", shape: "door", x: 560, y: 240 },
      ],
    },
    {
      id: "page-2",
      audioUrl: "/audio/books/otukai/page-2.mp3",
      englishText: "Buddy walks down the street. He sees the shop.",
      japaneseText: "バディが みちを あるくと、おみせが みえました。",
      prompt: "かんばんを さわって、おみせに はいろう！",
      targetId: "sign",
      background: "street",
      objects: [
        { id: "bird", shape: "bird", x: 180, y: 180 },
        { id: "house", shape: "house", x: 560, y: 200 },
        { id: "sign", shape: "sign", x: 360, y: 320 },
      ],
    },
    {
      id: "page-3",
      audioUrl: "/audio/books/otukai/page-3.mp3",
      englishText: "In the shop, Buddy sees many things. Can you find the milk?",
      japaneseText: "おみせには いろいろな ものが あります。ぎゅうにゅうは どれかな？",
      prompt: "ぎゅうにゅうを さわって！",
      targetId: "milk",
      background: "shop",
      objects: [
        { id: "milk", shape: "milk", x: 150, y: 220 },
        { id: "bread", shape: "bread", x: 330, y: 160 },
        { id: "apple", shape: "apple", x: 510, y: 220 },
        { id: "egg", shape: "egg", x: 360, y: 320 },
        { id: "banana", shape: "banana", x: 570, y: 380 },
      ],
    },
    {
      id: "page-4",
      audioUrl: "/audio/books/otukai/page-4.mp3",
      englishText: "Buddy takes the milk. Now he pays the shopkeeper.",
      japaneseText: "バディは ぎゅうにゅうを とりました。つぎは おかねを はらいます。",
      prompt: "おかねを さわって、はらおう！",
      targetId: "coin",
      background: "shop",
      objects: [
        { id: "shopkeeper", shape: "shopkeeper", x: 200, y: 260 },
        { id: "coin", shape: "coin", x: 540, y: 180 },
        { id: "apple", shape: "apple", x: 560, y: 380 },
      ],
    },
    {
      id: "page-5",
      audioUrl: "/audio/books/otukai/page-5.mp3",
      englishText: "Buddy puts the milk in his bag. \"Thank you!\" he says.",
      japaneseText: "バディは ぎゅうにゅうを バッグに いれます。「ありがとう！」",
      prompt: "バッグを さわって、ぎゅうにゅうを いれよう！",
      targetId: "bag",
      background: "shop",
      objects: [
        { id: "bag", shape: "bag", x: 180, y: 300 },
        { id: "shopkeeper", shape: "shopkeeper", x: 480, y: 220 },
        { id: "coin", shape: "coin", x: 560, y: 380 },
      ],
    },
    {
      id: "page-6",
      audioUrl: "/audio/books/otukai/page-6.mp3",
      englishText: "Buddy walks home with the milk.",
      japaneseText: "バディは ぎゅうにゅうを もって おうちへ かえります。",
      prompt: "おうちの ドアを さわって、ただいま！",
      targetId: "door",
      background: "street",
      objects: [
        { id: "bird", shape: "bird", x: 150, y: 180 },
        { id: "sign", shape: "sign", x: 560, y: 180 },
        { id: "door", shape: "door", x: 360, y: 320 },
      ],
    },
    {
      id: "page-7",
      audioUrl: "/audio/books/otukai/page-7.mp3",
      englishText: "Buddy gives the milk to Mom. \"Good job, Buddy!\" says Mom.",
      japaneseText: "バディが ママに ぎゅうにゅうを わたすと、「よく できたね！」と いいます。",
      prompt: "ママを さわって、おしまい！",
      targetId: "mom",
      background: "room",
      objects: [
        { id: "buddy", shape: "buddy", x: 200, y: 200 },
        { id: "mom", shape: "mom", x: 520, y: 240 },
        { id: "milk", shape: "milk", x: 360, y: 380 },
      ],
    },
  ],
} as const;
