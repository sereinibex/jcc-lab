import type { CompTier, MetaCompUnit } from '../types/s19';

export interface DeepGuideStage {
  id: string;
  tabLabel: string;
  phaseBadge: string;
  title: string;
  subtitle: string;
  tip: string;
  units: MetaCompUnit[];
  addSuggestions?: string[];
  showInactiveEmblemRule?: boolean;
}

export interface DeepGuideEquipPlan {
  unitName: string;
  role: string;
  primaryIds: number[];
  altIds: number[];
  note?: string;
}

export interface DeepGuide {
  id: string;
  compName: string;
  tier: CompTier;
  patch: string;
  date: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  jccCode: string;
  summary: string;
  highlights: string[];
  equipPlans: DeepGuideEquipPlan[];
  augments: {
    tip: string;
    silver: string[];
    gold: string[];
    prismatic: string[];
  };
  stages: DeepGuideStage[];
}

export const DEEP_GUIDES: DeepGuide[] = [
  {
    id: 'guide-kami-95-192d',
    compName: '卡牌史密奇九五',
    tier: 'S+',
    patch: '19.2d',
    date: '12-30',
    title: '卡牌史密奇九五（卡密 95）· 7 阶段完整变阵教学',
    shortTitle: '卡密 95 · 7 阶段变阵详解',
    subtitle: '含前期双打工、3 套 8 人口无脑解史密奇公式、9 人口巴德精准控转职与 9/10 级终极站位',
    jccCode: '【阵容码】#「铲研所」卡牌史密奇九五#MjE5OTQ2MzczNDEwNjgyMzcxNzk4NDcwMDc2MTQw',
    summary:
      '当前 19.2d 版本上限最高的九五运营阵之一，大成基本只输大成娑娜（琴女）；对版本热门的「编舞亚索永恩」与「护卫狗头烈娜塔」压制力极强（2★ 纯暴力装史密奇一技能即可秒杀）。核心难点在于保血上 9、无脑凑 9 羁绊解锁史密奇，以及 9 级上巴德精准控出「迅击鼓手转」或「主宰转」。',
    highlights: [
      '强推双经济海克斯起步：4-2 拉 8 不 D 牌扛血量，最快 4-5 直接冲 9；血量告急时果断迫降爵士天使或薇恩吃分',
      '3 套 8 人口解锁公式全用低费卡 + 7 级解锁卡即可稳开 8 非单人羁绊，上 9 补任意 1 张对应羁绊卡 1 秒解锁史密奇',
      '9 人口黑科技：先上巴德凑 3 爵士，全队未激活羁绊仅剩「1 主宰 + 1 迅击鼓手」，史密奇 100% 必发这两枚神转之一',
    ],
    equipPlans: [
      {
        unitName: '崔斯特',
        role: '主C · 法系持续输出',
        primaryIds: [539, 31008, 565],
        altIds: [521, 553, 617],
        note: '控出「迅击鼓手纹章」直接给卡牌，攻速拉满并打出高额真伤',
      },
      {
        unitName: '史密奇',
        role: '副主C · 纯暴力秒杀',
        primaryIds: [535, 618, 519],
        altIds: [577, 521, 615],
        note: '推荐纯暴力出装一技能直秒永恩/狗头；控出「主宰纹章」给史密奇自带免控+增伤',
      },
      {
        unitName: '盖伦',
        role: '主坦 · 前排核心',
        primaryIds: [581, 620, 618],
        altIds: [616, 31012, 597],
        note: '与其余前排一字顶满第 1 排；前期抢不到 2★ 盖伦/约里克时，先用 2★ 加里奥顶肉装过渡',
      },
      {
        unitName: '努努和威朗普',
        role: '副坦 / 功能位',
        primaryIds: [607],
        altIds: [583, 623],
        note: '多余散件给努努或洛补秘法手套（偷偷）或重伤/破甲功能装',
      },
    ],
    augments: {
      tip: '卡牌和史密奇本身自带超高上限，唯一怕撑不到 9 人口成型，因此强烈建议至少拿 2 个经济/升级类海克斯。',
      silver: ['资本利得', '后期专家', '银汤匙', '手气不错'],
      gold: ['一波带走俩', '闪若金鳞', '贪财', '时间跳跃', '后期收益', '纷乱头脑'],
      prismatic: ['升级咯！', '投资+', '金鳞精萃', '上进心'],
    },
    stages: [
      {
        id: 'early-yunara',
        tabLabel: '前期A·芸阿娜',
        phaseBadge: '阶段 1 · 前期打工 A（5人口）',
        title: '芸阿娜 3 离子火花连胜过渡',
        subtitle: '最佳开局之一：2★ 芸阿娜站右下角带羊刀打工，3-5 或更早拉 7 人口',
        tip: '前期以连胜保血为主，优先合羊刀，肉装先给 2★ 安妮顶前排；吉格斯放左下角分摊对位火力。',
        units: [
          { name: '伊莉丝', pos: 2 },
          { name: '安妮', pos: 3, equipIds: [581, 597] },
          { name: '可酷伯', pos: 4 },
          { name: '吉格斯', pos: 21 },
          { name: '芸阿娜', pos: 27, isCarry: true, equipIds: [539, 565] },
        ],
      },
      {
        id: 'early-gnar',
        tabLabel: '前期B·纳尔',
        phaseBadge: '阶段 1 · 前期打工 B（5人口）',
        title: '纳尔 3 五杀 + 2 花式射手过渡',
        subtitle: '物理/攻速开局：前排安妮 + 奥拉夫顶第 1 排，主C 纳尔站右下角安全输出',
        tip: '纳尔后期本就要保留给卡牌开「2 花式射手」（后期退居左下角工具人），前期来牌顺非常省经济。',
        units: [
          { name: '安妮', pos: 2, equipIds: [581, 597] },
          { name: '奥拉夫', pos: 4 },
          { name: '卡尔萨斯', pos: 21 },
          { name: '莎弥拉', pos: 22 },
          { name: '纳尔', pos: 27, isCarry: true, equipIds: [539, 535] },
        ],
      },
      {
        id: 'unlock-kayle',
        tabLabel: '8级公式·法装',
        phaseBadge: '阶段 2 · 解锁公式 A（8人口 · 法装）',
        title: '法系开局：7 级解凯尔，8 人口稳开 8 非单人羁绊',
        subtitle: '无需抢任何热门高费卡，全低费 + 凯尔稳开 8 羁绊（法爆/虚空杖开局首选）',
        tip: '4-2 左右拉 8 不 D 牌扛血量；上 9 补任意 1 张「编舞师（盖伦）/ R&B（梅尔）/ 心之钢（凯隐）」即可立刻 9 羁绊解锁史密奇！',
        addSuggestions: ['盖伦', '梅尔', '凯隐'],
        units: [
          { name: '安妮', pos: 0 },
          { name: '加里奥', pos: 1, equipIds: [581, 620] },
          { name: '斯维因', pos: 2 },
          { name: '奥拉夫', pos: 3 },
          { name: '卡蜜尔', pos: 4 },
          { name: '佛耶戈', pos: 5 },
          { name: '巴德', pos: 21 },
          { name: '凯尔', pos: 27, isCarry: true, equipIds: [539, 565, 31008] },
        ],
      },
      {
        id: 'unlock-vayne',
        tabLabel: '8级公式·物理',
        phaseBadge: '阶段 2 · 解锁公式 B（8人口 · 物理装）',
        title: '物理开局：7 级解薇恩，8 人口稳开 8 非单人羁绊',
        subtitle: '合出无尽/杀人剑/血手时走薇恩打工，6 前排顶满第 1 排，纳尔左下、薇恩右下',
        tip: '同样 0 热门高费卡稳开 8 羁绊；上 9 补任意 1 张「编舞师（盖伦）/ R&B（梅尔）/ 爵士乐（巴德）」即可 1 秒解锁史密奇！',
        addSuggestions: ['盖伦', '梅尔', '巴德'],
        units: [
          { name: '安妮', pos: 0 },
          { name: '加里奥', pos: 1, equipIds: [581, 620] },
          { name: '斯维因', pos: 2 },
          { name: '奥拉夫', pos: 3 },
          { name: '佛耶戈', pos: 4 },
          { name: '凯隐', pos: 5 },
          { name: '纳尔', pos: 21 },
          { name: '薇恩', pos: 27, isCarry: true, equipIds: [539, 535, 519] },
        ],
      },
      {
        id: 'unlock-dual',
        tabLabel: '8级公式·双核',
        phaseBadge: '阶段 2 · 解锁公式 C（8人口 · 多装备局）',
        title: '装备极多局：凯尔 + 薇恩双解，8 人口双核锁血',
        subtitle: '物理法系装备全齐时同时解锁凯尔与薇恩，纳尔/巴德站左下，双 C 齐站右下角',
        tip: '8 人口战力极强可直接保血冲 9；上 9 补任意 1 张「R&B（梅尔）」或「心之钢（凯隐）」即可立刻解锁史密奇！',
        addSuggestions: ['梅尔', '凯隐'],
        units: [
          { name: '安妮', pos: 1 },
          { name: '加里奥', pos: 2, equipIds: [581, 620] },
          { name: '斯维因', pos: 3 },
          { name: '奥拉夫', pos: 4 },
          { name: '纳尔', pos: 21 },
          { name: '巴德', pos: 22 },
          { name: '薇恩', pos: 26, isCarry: true, equipIds: [535, 618, 519] },
          { name: '凯尔', pos: 27, isCarry: true, equipIds: [539, 565, 31008] },
        ],
      },
      {
        id: 'lv9-bard-emblem',
        tabLabel: '9级控转职',
        phaseBadge: '阶段 3 · 9人口黑科技「精准控转职」',
        title: '9 人口上巴德：100% 稳定控出「迅击转」或「主宰转」',
        subtitle: '前排一字排开不单顶，纳尔/巴德站左下角，史密奇 + 崔斯特双 C 站右下角',
        tip: '上 9 先大 D 搜 2★ 卡牌 + 2★ 史密奇锁血，随后上巴德凑 3 爵士：此时未激活非单人羁绊仅剩「1 主宰」与「1 迅击鼓手」，史密奇必发其一！迅击转给卡牌、主宰转给史密奇，拿到后立刻下巴德换洛或芮尔。',
        showInactiveEmblemRule: true,
        units: [
          { name: '努努和威朗普', pos: 1, equipIds: [607] },
          { name: '佛耶戈', pos: 2 },
          { name: '加里奥', pos: 3 },
          { name: '约里克', pos: 4 },
          { name: '盖伦', pos: 5, equipIds: [581, 620, 618] },
          { name: '纳尔', pos: 21 },
          { name: '巴德', pos: 22 },
          { name: '史密奇', pos: 26, isCarry: true, equipIds: [535, 618, 519] },
          { name: '崔斯特', pos: 27, isCarry: true, equipIds: [539, 31008, 565] },
        ],
      },
      {
        id: 'lv9-final-rakan',
        tabLabel: '9/10级大成',
        phaseBadge: '阶段 4 · 9/10人口终极吃鸡大成',
        title: '终极成型站位（控出转职后巴德换洛）',
        subtitle: '控出转职且解锁洛后下巴德上洛开 3 编舞师（未解洛前先挂芮尔）',
        tip: '经济够上 10 人口优先补「娑娜（琴女）」或「奈德丽（豹女）」拉满吃鸡上限。',
        addSuggestions: ['芮尔', '娑娜', '奈德丽'],
        units: [
          { name: '洛', pos: 0, equipIds: [607] },
          { name: '努努和威朗普', pos: 1, equipIds: [607] },
          { name: '佛耶戈', pos: 2 },
          { name: '加里奥', pos: 3 },
          { name: '约里克', pos: 4 },
          { name: '盖伦', pos: 5, equipIds: [581, 620, 618] },
          { name: '纳尔', pos: 21 },
          { name: '史密奇', pos: 26, isCarry: true, equipIds: [535, 618, 519] },
          { name: '崔斯特', pos: 27, isCarry: true, equipIds: [539, 31008, 565] },
        ],
      },
    ],
  },
];

export function findDeepGuideForComp(compName: string): DeepGuide | null {
  const clean = String(compName || '').trim();
  if (!clean) return null;
  return DEEP_GUIDES.find((g) => g.compName === clean) || null;
}
