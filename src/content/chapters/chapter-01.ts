import { asset, type ChapterContent, type ContentBlock } from '../types';
import routePoints from './chapter-01-route.json';
import { bookContents } from '../bookContents';
import { endingArtwork } from './chapter-01-ending';

const p = (text: string): ContentBlock => ({ type: 'paragraph', text });
const photo = (number: number, alt: string, caption: string): ContentBlock => ({
  type: 'photo',
  src: asset(`chapter-01/photo-${String(number).padStart(2, '0')}.webp`),
  alt,
  caption,
});
const albumPhoto = (number: number, alt: string, caption: string) => ({
  src: asset(`chapter-01/photo-${String(number).padStart(2, '0')}.webp`),
  alt,
  caption,
});

const chapter: ChapterContent = {
  id: 'chapter-01',
  contentsDesign: asset('screen/notebook-chapter.webp'),
  bookContents,
  diaryPages: [
    {
      src: asset('chapter-01/diary-base.webp'),
      alt: '鸥宝日记第一页：来自西伯利亚的小红嘴鸥鸥宝第一次远行',
      footprints: Array(10).fill(asset('chapter-01/diary-footprint.webp')),
    },
    {
      src: asset('chapter-01/diary-base.webp'),
      alt: '鸥宝日记第二页：鸥宝带着期待踏上奇妙的远行',
      footprints: Array(10).fill(asset('chapter-01/diary-footprint.webp')),
    },
  ],
  opening: {
    greeting: '你好呀，我是',
    title: '鸥宝！',
    illustration: asset('oubao.webp'),
    illustrationAlt: '鸥宝展开翅膀向你打招呼',
    annotation: '4个月的我\n第一次远行',
    companions: [
      { name: '我们一家', src: asset('family.webp'), alt: '鸥宝与戴相机的爸爸、围粉色围巾的妈妈' },
      { name: '妈妈', src: asset('mother.webp'), alt: '围着粉色围巾、穿着粉色衣服的鸥妈妈' },
      { name: '爸爸', src: asset('father.webp'), alt: '戴墨镜、系领带、挎着相机的鸥爸爸' },
    ],
    paragraphs: [
      '嘎嘎！🥳我是鸥宝！一只来自西伯利亚的小红嘴鸥～',
      '我才4个月哦，是鸥鸥家族里的小萌新，第一次跟着大家一起长途飞行！',
      '妈妈轻轻跟我说，前方有山有水，美得像童话。',
      '我扑扇着软软的小翅膀，心里咚咚跳，超级期待这次奇妙的远行……',
    ],
  },
  diary: {
    title: '初见，汉江',
    date: '11月14日',
    weekday: '星期六',
    weather: '晴',
    paragraphs: [
      '头一回跟着大家出远门！妈妈在前面不停喊“跟上哦，别掉队～”我飞得歪歪扭扭，但还是紧紧贴着大部队的尾巴，嘿嘿。',
      '“到了吗到了吗”“水甜不甜”……一路上我问了妈妈八百遍。',
      '呼——翅膀酸得发抖！雪山从底下溜走，云层蹭着肚皮，我们终于落在一条亮亮的江上。',
      '妈妈说，这里叫汉中，是我们冬天温暖的落脚地。',
      '我歪着小脑袋打量：江水清的哟，能瞧见水里游来游去的小鱼，远处有人举着手机朝我们笑，我赶紧抿紧红红的小嘴，害羞极啦。',
      '原来世界这么大，冬天也能暖暖的！',
      '明天，我要好好认识这条美丽的江。',
    ],
    signature: '——鸥宝在汉中越冬的第1天',
  },
  galleryExtras: [
    {
      src: asset('oubao.webp'),
      alt: '鸥宝展开翅膀向新朋友打招呼',
      caption: '你好呀，我是鸥宝。',
    },
    {
      src: asset('family.webp'),
      alt: '鸥宝和爸爸妈妈一家三口',
      caption: '第一次和爸爸妈妈一起远行。',
    },
    {
      src: asset('mother.webp'),
      alt: '围着粉色围巾的鸥宝妈妈',
      caption: '妈妈一路在前面照顾我。',
    },
    {
      src: asset('father.webp'),
      alt: '戴着墨镜、带着相机的鸥宝爸爸',
      caption: '爸爸把旅途也认真记录下来。',
    },
  ],
  video: {
    title: '鸥宝的 Vlog',
    poster: asset('chapter-01/vlog-poster.webp'),
    src: asset('chapter-01/vlog.mp4'),
    aiGenerated: true,
    caption: '第一集：鸥宝来啦！跟着鸥宝一家，看看第一次抵达汉江的旅程。',
  },
  article: {
    title: '西伯利亚的朋友，又来啦！',
    subtitle: '红嘴鸥连续19年来汉中越冬',
    author: '记者 朱媛媛',
    blocks: [
      p('初冬的汉江，风掠水面，波光碎金。'),
      photo(2, '红嘴鸥展开双翼飞过汉江，身后是城市与江岸', '飞越山海，落在汉江。'),
      p(
        '11月14日，白羽红喙的红嘴鸥成群盘旋，轻轻落进天汉湿地公园的江面。它们从西伯利亚长途迁徙而来，也是汉中市民年年翘首以盼的“老朋友”。自2008年首次现身至今，这群远客已连续19年如约来汉越冬。',
      ),
      p(
        '“10月16日，到了2只，现在陆续到了1000多只了。来得一年比一年早、数量一年比一年多。”79岁的汉中市红嘴鸥保护协会志愿者蔡祥庆告诉记者。2008年冬，他和几名退休老人在汉江边意外发现几只罕见的鸟。经专家辨认，正是来自西伯利亚的红嘴鸥。',
      ),
      p('彼时它们只是稀客，寥寥几只落在水面，引来不少人驻足。谁也没想到，这一落脚，就是19年。'),
      p(
        '2025年冬，天汉湿地公园一度记录到7000多只红嘴鸥，江面鸥影翻涌，或贴水低翔，或集群嬉游。待到次年3月，它们又一路北返西伯利亚。',
      ),
      photo(14, '汉江上成群的红嘴鸥与对岸城市', '一江鸥影，是这座城冬日的风景。'),
      p(
        '鸥群年年归来，脚下的汉江也在悄悄变样。天汉湿地公园内，219 座生态岛屿星罗棋布，314 种植物、30 余种鱼类在此共生，140 余种鸟类把这里当作驿站和家园。水清能见鱼影，岸绿可栖飞鸟，柔性治水与海绵城市的理念，在一江两岸化作了实实在在的生态答卷。鸟儿是最诚实的“环境考官”—— 红嘴鸥愿意年复一年长途飞来落脚，本身就是对汉中生态投下的信任票。',
      ),
      photo(7, '俯瞰天汉湿地公园江岸，市民沿着岸边观鸥', '水清岸绿，远客有了安心的落脚地。'),
      p(
        '这份信任，也被一群人轻轻接住。十余年前，几位退休老人因“鸥”结缘，自发组建起“红嘴鸥之家”。他们自掏腰包调配鸥食，风雨无阻到江边投喂、守望、记录，在人鸥之间拉起一条温柔的纽带。2025年，在政府牵头下，汉中市红嘴鸥保护协会成立。',
      ),
      p(
        '“鸥小宝，回来吃饭啦！”早7点、下午4点多，62岁志愿者余晓华的呼唤准时落在江面。鸥群应声拢来，她一把把撒下备好的鸥食：“无糖无盐，干净，也方便游客。”投喂之外，协会协会还管巡护、劝阻不文明投喂、讲解观鸟常识。',
      ),
      p(
        '红嘴鸥年年归来，也带动更多“稀客”打卡汉江。彩鹮、卷羽鹈鹕、中华秋沙鸭、白腰杓鹬，乃至迷途而来的北极三趾鸥，都曾在此短暂停留。据统计，每年有超过6万只候鸟途经汉中停留补给。汉江用持续向好的水质，回应着远客的奔赴。汉中用日复一日的守护，留住了这份跨越万里的相逢。',
      ),
      photo(13, '金色落日下红嘴鸥飞过汉江，水面映出夕阳', '把冬天的约定，写进晚霞里。'),
      p(
        '清晨，鸥群再次振翅掠过江面。它们不知道，自己早已成为这座城市冬天最准时的明信片。而这场跨越19个春秋的鸥鸟之约，还会在汉江边，一年一年地续下去。',
      ),
    ],
  },
  journey: {
    title: '原来，我飞了这么远',
    description: '拖动海鸥与地标，沿着手绘地图看看我来时的路。',
    // 下方分层地图使用用户提供的路线与日期；起终点用于通用回退页。
    stops: [
      { label: '西伯利亚', note: '出发的地方' },
      { label: '汉中 · 汉江', note: '冬天温暖的落脚地' },
    ],
    aerial: { src: asset('chapter-01/photo-06.webp'), alt: '从空中俯瞰汉江与沿岸观鸥的人群' },
    map: {
      base: asset('chapter-01/migration/map.webp'),
      paper: asset('screen/migration-paper.webp'),
      scene: asset('screen/migration-scene.webp'),
      route: asset('chapter-01/migration/route.webp'),
      cursor: asset('chapter-01/migration/gull.webp'),
      mascot: asset('chapter-01/migration/oubao-flying.webp'),
      routePoints,
      stops: [
        {
          id: 'siberia',
          label: '西伯利亚',
          note: '9月中旬启程',
          x: 1205,
          y: 863,
          marker: asset('chapter-01/migration/point-siberia.webp'),
          markerWidth: 84,
        },
        {
          id: 'inner-mongolia',
          label: '内蒙古自治区',
          note: '途经站点',
          x: 1361,
          y: 2045,
          marker: asset('chapter-01/migration/point-inner-mongolia.webp'),
          markerWidth: 45,
        },
        {
          id: 'shahu',
          label: '宁夏沙湖',
          note: '9月下旬—10月上旬',
          x: 1295,
          y: 2160,
          marker: asset('chapter-01/migration/point-shahu.webp'),
          markerWidth: 45,
        },
        {
          id: 'yanan',
          label: '延安·延河',
          note: '10月上旬—中旬',
          x: 1336,
          y: 2384,
          marker: asset('chapter-01/migration/point-yanan.webp'),
          markerWidth: 45,
        },
        {
          id: 'xian',
          label: '西安',
          note: '10月中旬',
          x: 1164,
          y: 2553,
          marker: asset('chapter-01/migration/point-xian.webp'),
          markerWidth: 45,
        },
        {
          id: 'hanzhong',
          label: '汉中·汉江',
          note: '10月下旬抵达',
          x: 1016,
          y: 2838,
          marker: asset('chapter-01/migration/point-hanzhong.webp'),
          markerWidth: 84,
        },
      ],
    },
  },
  game: {
    src: asset('game/oubao-hanzhong/index.html'),
    title: '鸥宝的汉中暖冬手账互动游戏',
  },
  album: [
    {
      id: 'album-01',
      title: '在汉江，轻轻落脚',
      photos: [
        albumPhoto(1, '暖色江面前，一只红嘴鸥在木桩上张开双翼', '第一次落脚，先舒展一下翅膀。'),
        albumPhoto(3, '一只红嘴鸥展开双翼，另一只停在木桩上', '江面上，也有伙伴的回应。'),
      ],
    },
    {
      id: 'album-02',
      title: '风从翅膀下经过',
      photos: [
        albumPhoto(2, '红嘴鸥飞过汉江，远处是城市与江岸', '迎着冬日的光，飞向汉江。'),
        albumPhoto(12, '浅色江景前，一只红嘴鸥展开翅膀飞行', '把轻盈的身影留在风里。'),
      ],
    },
    {
      id: 'album-03',
      title: '每一次振翅',
      photos: [
        albumPhoto(4, '红嘴鸥贴近水面飞行，双翼与倒影相映', '掠过水面，留下一道倒影。'),
        albumPhoto(5, '几只红嘴鸥在江边木桩上方交错展翅', '看，伙伴们都来了。'),
      ],
    },
    {
      id: 'album-04',
      title: '暖光里的身影',
      photos: [
        albumPhoto(8, '金色树影前，一只红嘴鸥振翅飞起', '岸边的暖色，映在白羽上。'),
        albumPhoto(9, '江水上方，一只红嘴鸥在木桩边展开双翼', '每次起飞，都带着新的好奇。'),
      ],
    },
    {
      id: 'album-05',
      title: '和江水打个招呼',
      photos: [
        albumPhoto(10, '红嘴鸥在水面展翅，脚边溅起水花', '水花是汉江的招呼。'),
        albumPhoto(18, '一只红嘴鸥安静浮在浅色水面上', '也可以慢下来，漂一会儿。'),
      ],
    },
    {
      id: 'album-06',
      title: '岸边，都是相逢',
      photos: [
        albumPhoto(6, '从空中看汉江岸线，水面有鸥群，岸边聚集着观鸥人群', '从空中看看冬日的江岸。'),
        albumPhoto(7, '从空中看城市与江岸步道，市民沿岸观鸥', '一条江，连接城市与飞鸟。'),
      ],
    },
    {
      id: 'album-07',
      title: '江边来了许多人',
      photos: [
        albumPhoto(11, '江边步道上聚集着人群，身旁有大量红嘴鸥飞舞', '一场冬日的相逢。'),
        albumPhoto(16, '阳光下的江边，人们与成群飞鸟同在画面中', '镜头里，是人与飞鸟相遇的瞬间。'),
      ],
    },
    {
      id: 'album-08',
      title: '在这座城的冬天',
      photos: [
        albumPhoto(14, '汉江上成群的红嘴鸥与对岸城市建筑', '江面上，鸥影与城市相望。'),
        albumPhoto(17, '一只飞鸟掠过城市建筑前方', '飞过城市，也飞进冬天的记忆。'),
      ],
    },
    {
      id: 'album-09',
      title: '把约定留给晚霞',
      photos: [
        albumPhoto(15, '灰色水面上方，一只飞鸟掠过', '从白昼的水面掠过。'),
        albumPhoto(13, '夕阳映亮汉江，红嘴鸥在金色水面上空飞舞', '把冬天的约定，写进晚霞里。'),
      ],
    },
  ],
  ending: {
    text: '明天，我要好好认识这条美丽的江。',
    nextChapterId: 'chapter-02',
    artwork: endingArtwork,
  },
};

export default chapter;
