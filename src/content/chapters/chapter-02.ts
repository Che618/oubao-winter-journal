import { asset, type ChapterContent, type ContentBlock } from '../types';
import { bookContents } from '../bookContents';

const p = (text: string): ContentBlock => ({ type: 'paragraph', text });
const photo = (number: number, alt: string, caption: string): ContentBlock => ({
  type: 'photo',
  src: asset(`chapter-02/photo-${String(number).padStart(2, '0')}.webp`),
  alt,
  caption,
});

const chapter: ChapterContent = {
  id: 'chapter-02',
  bookContents,
  artworkPages: [
    {
      src: asset('chapter-02/diary-page.webp'),
      alt: '第二期汇群，鸥宝日记内页：12月20日，星期天，天气晴。鸥宝观察到江边来了许多人。',
    },
    {
      src: asset('chapter-02/guide-01.webp'),
      alt: '文明观鸥指南：鸟界吃货，红嘴鸥的天然食物与适宜鸥粮。',
    },
    {
      src: asset('chapter-02/guide-02.webp'),
      alt: '汉江观鸥观鸟指南，介绍文明观鸥的注意事项。',
    },
    {
      src: asset('chapter-02/guide-03.webp'),
      alt: '观鸥主题漫画：文明观鸥，共赴冬日之约。',
    },
    {
      src: asset('chapter-02/game-transition.webp'),
      alt: '第二期汇群游戏衔接页：慧眼识鸥，共赴冬日之约。',
    },
  ],
  chapterContents: true,
  opening: {
    title: '江边来了一群人',
    paragraphs: ['鸥群陆续抵达汉江，江边也迎来了许多观鸥的人。'],
    illustration: asset('oubao.webp'),
    illustrationAlt: '鸥宝',
  },
  diary: {
    title: '江边来了许多人',
    date: '12月20日',
    weekday: '星期天',
    weather: '晴',
    paragraphs: ['今天江边来了好多客人，大家和我们一起看江、看鸥。'],
    signature: '——鸥宝日记',
  },
  video: {
    title: '鸥宝的 Vlog',
    poster: asset('chapter-02/video-poster.webp'),
    src: asset('chapter-02/video.mp4'),
    caption: '第二期：汇群。跟着鸥宝看看汉江边的人与鸥，如何共享这个冬天。',
  },
  article: {
    title: '一江鸥影引客来',
    titleArtwork: asset('chapter-02/article-title.webp'),
    subtitle: '文明观鸥成汉江冬日新风尚',
    author: '记者 张玉文',
    blocks: [
      p(
        '11月28日初冬，汉江汉中城区段风日清和，粼粼波光之上，成群结队的红嘴鸥白羽翻飞，清脆啼鸣顺着江风漫过堤岸。',
      ),
      photo(1, '红嘴鸥停在江面木桩上，步道上有行人', '冬日汉江，人与鸥相逢。'),
      p(
        '随着越冬鸥群陆续抵达，天汉湿地公园的观鸥点持续升温，沿着亲水步道一路走去，本地市民、外地游客与鸟类爱好者纷至沓来，在有序守望中共享这场跨越万里的冬日相逢。',
      ),
      p(
        '家住汉台区的市民张秀兰，一大早便牵着孙女守在指定观鸥区。祖孙俩捏着鸥粮，踮着脚尖轻轻撒向水面，引得鸥群缓缓聚拢，在脚边划出细碎的水纹。',
      ),
      photo(2, '三只红嘴鸥在汉江上空飞翔', '在指定观鸥区轻轻守望。'),
      p(
        '“年年都来看鸥，前几年还有人揣着面包、火腿肠来喂，这两年不一样了，许多游客手里基本都是正规鸥粮。”张秀兰笑着说，孙女的学校前不久刚开展了红嘴鸥保护小课堂，孩子一到江边就主动当起小小监督员，提醒身边的人不能乱喂东西。在她眼里，江面上逐年增多的鸥影，和岸边越来越守规矩的游人，都是汉江边最让人暖心的冬日变化。',
      ),
      p(
        '顺着步道往南的观景平台上，举着手机拍摄延时画面的陈昊格外专注。这位专程从四川广元自驾而来的游客，原本的陕南行程只规划了古镇与山水，刷到社交平台的观鸥视频后，特意把汉江湿地公园加进了打卡清单。',
      ),
      photo(3, '红嘴鸥停在临江木栏杆上，背景是汉江与城市', '把汉江冬日留在镜头里。'),
      p(
        '“之前在别的城市也见过红嘴鸥，没想到汉中的江景配鸥群氛围感这么足。”陈昊一边调整拍摄角度一边说，原本预想岸边会人挤人乱糟糟，到了才发现有清晰的观鸥分区、志愿者随时引导，整体体验远超预期。',
      ),
      p(
        '据现场志愿者介绍，进入11月下旬以来，外地游客占比明显提升，不少周边省市的游客将“汉江观鸥”纳入冬日出行行程，白羽红喙的鸥鸟，正成为汉中冬日文旅的一张鲜活名片。',
      ),
      photo(4, '一只红嘴鸥贴近水面飞行', '汉江观鸥成为冬日出行新选择。'),
      p(
        '离主人群稍远的浅滩边，架着长焦镜头的鸟类爱好者李鸣已经蹲守了三个上午。跑过国内十余个观鸟点的他，每年秋冬都会循着候鸟迁徙路线出行，今年是第一次专程赶赴汉中。',
      ),
      p(
        '“这里水质干净，天然食源充足，鸥群不用争抢杂食，状态特别放松。”李鸣坦言，最让他惊喜的是观鸥秩序，很少有人追赶哄闹、近距离惊飞鸥群，鸟儿敢落在离岸边几米远的水面，拍摄起来格外顺畅。在他的取景框里，红嘴鸥或掠水捕食，或静立梳羽，与两岸的绿植步道、粼粼波光相映成趣，满是自然舒展的生机。',
      ),
      photo(5, '成群红嘴鸥在汉江水面和栖息木桩附近活动', '给鸥群留出自在活动的空间。'),
      p(
        '从零星驻足到有序观鸥，从随意投喂到科学护鸥，红嘴鸥连续19年的冬日赴约，既见证着汉江生态的持续向好，也在潜移默化中涵养着城市的文明共识。',
      ),
      photo(6, '红嘴鸥飞过汉江岸边的垂柳', '有序守望，让人与鸥共享江岸。'),
      p('江畔翻飞的白羽，与岸边文明守望的身影相向而行，一同构成了这个冬天最温暖动人的汉江图景。'),
      photo(7, '市民沿汉江岸边观鸥，城市楼宇位于对岸', '江畔白羽翻飞。'),
      photo(8, '孩子们坐在江边观看水面上的红嘴鸥', '文明观鸥，共赴冬日之约。'),
    ],
  },
  album: [
    {
      id: 'huiqun-gallery',
      title: '江边相逢',
      photos: [
        {
          src: asset('chapter-02/photo-01.webp'),
          alt: '红嘴鸥停在江面木桩上，步道上有行人',
          caption: '冬日汉江，人与鸥相逢。',
        },
        {
          src: asset('chapter-02/photo-02.webp'),
          alt: '三只红嘴鸥在汉江上空飞翔',
          caption: '白羽迎着江风飞翔。',
        },
        {
          src: asset('chapter-02/photo-03.webp'),
          alt: '红嘴鸥停在临江木栏杆上，背景是汉江与城市',
          caption: '把汉江冬日留在镜头里。',
        },
        {
          src: asset('chapter-02/photo-04.webp'),
          alt: '一只红嘴鸥贴近水面飞行',
          caption: '贴着水面，轻轻掠过。',
        },
        {
          src: asset('chapter-02/photo-05.webp'),
          alt: '成群红嘴鸥在汉江水面和栖息木桩附近活动',
          caption: '给鸥群留出自在活动的空间。',
        },
        {
          src: asset('chapter-02/photo-06.webp'),
          alt: '红嘴鸥飞过汉江岸边的垂柳',
          caption: '柳色与白羽相映。',
        },
        {
          src: asset('chapter-02/photo-07.webp'),
          alt: '市民沿汉江岸边观鸥，城市楼宇位于对岸',
          caption: '有序守望，让人与鸥共享江岸。',
        },
        {
          src: asset('chapter-02/photo-08.webp'),
          alt: '孩子们坐在江边观看水面上的红嘴鸥',
          caption: '文明观鸥，共赴冬日之约。',
        },
      ],
    },
  ],
  game: {
    src: asset('game/ouou-find-differences/index.html?v=final-screen-20261226'),
    title: '鸥鸥找不同',
    returnAfterCompleteOnly: true,
  },
  ending: {
    text: '让我们一起守望汉江边的冬日约定。',
    previousChapterId: 'chapter-01',
    nextChapterId: 'chapter-03',
  },
};

export default chapter;
