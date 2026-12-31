import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  SafeAreaView,
  Alert,
  Platform,
  StatusBar,
  Image,
  ImageSourcePropType,
  Dimensions,
  BackHandler,
  ToastAndroid,
  Keyboard,
  AppState,
  AppStateStatus,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as ImagePicker from 'expo-image-picker';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

interface RecipeStep {
  title: string;
  description: string;
  waitNote?: string;
}

interface FruitInfo {
  name: string;
  liquorName: string;
  season: string;
  recLiquorL: string;
  recAbv: string;
  recSugarKg: string;
  bulkVolumePerKg: number;
  moistureRate: number;
  harvestDays: number;
  summary: string;
  steps: RecipeStep[];
  caution: string;
  flavorProfile: {
    high: string;
    medium: string;
    low: string;
  };
}

interface JournalEntry {
  id: string;
  liquorName: string;
  fruitName: string;
  brewDate: string;
  harvestDate: string;
  baseAbv: number;
  expectedAbv: string;
  expectedVolume: string;
  fruitKg: string;
  liquorL: string;
  sugarKg?: string;
  memo?: string;
  alarmEnabled?: boolean;
  notificationId?: string;
  completed?: boolean;
}

type RiceType = '맵쌀' | '찹쌀';
type BrewStageType = '단양주' | '이양주' | '삼양주';
type ProcessMethodType = '죽' | '범벅' | '백설기' | '구멍떡' | '고두밥';

const BASE_PROCESS_METHODS: ProcessMethodType[] = ['죽', '범벅', '백설기', '구멍떡'];
const SAMYANG_DEOTSUL1_METHODS: ProcessMethodType[] = ['죽', '범벅', '고두밥'];
const VESSEL_SIZES_L = [3, 4, 5, 8, 10, 15, 20];

interface DeotsulInput {
  riceType: RiceType;
  riceKg: string;
  waterL: string;
  date: string;
  processMethod: ProcessMethodType;
}

interface BrewPhotoEntry {
  id: string;
  uri: string;
  date: string;
  note?: string;
}

interface TraditionalJournalEntry {
  id: string;
  title: string;
  seqNumber?: number;
  liquorName?: string;
  brewType: BrewStageType;
  nuruk: string;
  nurukG: string;
  baseRiceType: RiceType;
  baseProcessMethod: ProcessMethodType;
  baseRiceKg: string;
  baseWaterL: string;
  baseDate: string;
  harvestDate: string;
  deotsuls: DeotsulInput[];
  filterBase: boolean;
  beopje: boolean;
  vesselCapacityL?: number;
  photos?: BrewPhotoEntry[];
  memo?: string;
  completed?: boolean;
}

type ActiveTab = 'calculator' | 'traditional';
type CalendarTarget =
  | { mode: 'brew' }
  | { mode: 'harvest'; journalId: string; liquorName: string }
  | { mode: 'trad_base' }
  | { mode: 'trad_harvest' }
  | { mode: 'trad_harvest_journal'; journalId: string; title: string }
  | { mode: 'trad_deotsul_journal'; journalId: string; index: number; title: string }
  | { mode: 'trad_deotsul'; index: number }
  | { mode: 'popup_photo_entry'; photoId: string }
  | { mode: 'popup_trad_base'; title: string }
  | { mode: 'popup_trad_deotsul'; index: number; title: string };

type RecipePopupState =
  | { kind: 'trad'; item: TraditionalJournalEntry }
  | { kind: 'damgeum'; item: JournalEntry }
  | null;

interface PhotoPreviewState {
  photos: BrewPhotoEntry[];
  index: number;
}

const STORAGE_KEY = '@fruit_liquor_journal_v2';
const TRAD_STORAGE_KEY = '@traditional_liquor_journal_v1';
const TRAD_SEQ_KEY = '@traditional_liquor_seq_v1';
const LEGACY_KEYS = ['@fruit_liquor_journal_v1', '@fruit_liquor_journal'];
const DRAFT_KEYS = [
  '@fruit_liquor_draft_v1',
  '@traditional_liquor_draft_v1',
  '@liquor_calc_draft',
];
const SCREEN_HEIGHT = Dimensions.get('window').height;
const PHOTO_STAGE_WIDTH = Math.min(264, Dimensions.get('window').width - 132);

const FRUIT_IMAGES: Record<string, ImageSourcePropType> = {
  개복숭아: require('./assets/fruits/gaeboksunga.png'),
  건대추: require('./assets/fruits/geondaechu.png'),
  금귤: require('./assets/fruits/geumgyul.png'),
  대추: require('./assets/fruits/daechu.png'),
  돌배: require('./assets/fruits/dolbae.png'),
  매실: require('./assets/fruits/maesil.png'),
  모과: require('./assets/fruits/mogwa.png'),
  무화과: require('./assets/fruits/muhwagwa.png'),
  복분자: require('./assets/fruits/bokbunja.png'),
  비파: require('./assets/fruits/bipa.png'),
  살구: require('./assets/fruits/salgu.png'),
  오디: require('./assets/fruits/odi.png'),
  자두: require('./assets/fruits/jadu.png'),
};

const FRUITS: FruitInfo[] = [
  {
    name: '개복숭아',
    liquorName: '개복숭아주',
    season: '6월 ~ 7월 초',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.1',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.55,
    harvestDays: 90,
    summary: '야생 개복숭아의 화사한 향과 깔끔한 산미를 살리는 초여름 담금주',
    steps: [
      { title: '세척 및 잔털 제거', description: '베이킹소다나 굵은소금으로 잔털과 이물질을 씻어 헹굽니다.' },
      { title: '완전 건조', description: '물기를 빼고 겉표면이 마를 때까지 말립니다.' },
      { title: '병에 담고 술 붓기', description: '개복숭아와 설탕을 넣고 35도 담금주를 붓습니다.', waitNote: '약 90일 숙성' },
    ],
    caution: '잔털 제거와 건조가 중요하며 90~100일 전후로 열매를 건져내세요.',
    flavorProfile: { high: '화사한 향이 선명합니다.', medium: '새콤달콤하고 깔끔합니다.', low: '가볍고 부드럽습니다.' },
  },
  {
    name: '건대추',
    liquorName: '건대추주',
    season: '연중 판매',
    recLiquorL: '4.0',
    recAbv: '50',
    recSugarKg: '0',
    bulkVolumePerKg: 2.1,
    moistureRate: 0.05,
    harvestDays: 180,
    summary: '무가당 고도수로 깊고 진한 단향을 내는 담금주',
    steps: [
      { title: '닦기 및 건조', description: '주름 사이 먼지를 닦고 바짝 말립니다.' },
      { title: '병에 담기', description: '50도 담금주를 붓고 초기에는 하루 1회 뒤집어 줍니다.', waitNote: '약 180일 숙성' },
    ],
    caution: '부피가 크므로 여유 있는 유리병을 사용하세요.',
    flavorProfile: { high: '묵직하고 진합니다.', medium: '구수하고 달큰합니다.', low: '은은한 약주 느낌입니다.' },
  },
  {
    name: '금귤',
    liquorName: '금귤주',
    season: '11월 ~ 3월',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.15',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.5,
    harvestDays: 90,
    summary: '껍질째 담아 상큼한 시트러스 향을 즐기는 담금주',
    steps: [
      { title: '세척 및 건조', description: '식초물이나 베이킹소다로 씻고 물기를 제거합니다.' },
      { title: '구멍 내기 및 숙성', description: '껍질에 구멍을 내고 35도 담금주를 붓습니다.', waitNote: '약 90일 숙성' },
    ],
    caution: '껍질 잔류물 세척과 완전 건조가 필수입니다.',
    flavorProfile: { high: '시트러스 향이 선명합니다.', medium: '상큼하고 균형 잡힙니다.', low: '가벼운 리큐르 느낌입니다.' },
  },
  {
    name: '대추',
    liquorName: '대추주',
    season: '9월 ~ 10월',
    recLiquorL: '2.0',
    recAbv: '35',
    recSugarKg: '0',
    bulkVolumePerKg: 1.35,
    moistureRate: 0.25,
    harvestDays: 180,
    summary: '생대추의 은은한 단향을 담은 가을 담금주',
    steps: [
      { title: '세척 및 칼집', description: '흠집 없는 생대추를 씻어 말리고 살짝 칼집을 냅니다.' },
      { title: '숙성', description: '35도 담금주를 부어 밀봉합니다.', waitNote: '약 180일 숙성' },
    ],
    caution: '상처 난 열매는 제외하세요.',
    flavorProfile: { high: '정갈하게 우러납니다.', medium: '부드러운 단향입니다.', low: '순한 과실주입니다.' },
  },
  {
    name: '돌배',
    liquorName: '돌배주',
    season: '9월 ~ 11월',
    recLiquorL: '2.0',
    recAbv: '50',
    recSugarKg: '0',
    bulkVolumePerKg: 1.05,
    moistureRate: 0.65,
    harvestDays: 180,
    summary: '시원하고 청량한 돌배 풍미의 담금주',
    steps: [
      { title: '손질 및 건조', description: '세척 후 썰어 물기를 말립니다.' },
      { title: '숙성', description: '50도 담금주를 붓고 밀봉합니다.', waitNote: '약 180일 숙성' },
    ],
    caution: '씨방 정리 후 담그면 깔끔합니다.',
    flavorProfile: { high: '여운이 깊습니다.', medium: '시원하고 부드럽습니다.', low: '산뜻합니다.' },
  },
  {
    name: '매실',
    liquorName: '매실주',
    season: '5월 말 ~ 6월 중순',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.2',
    bulkVolumePerKg: 1.1,
    moistureRate: 0.6,
    harvestDays: 90,
    summary: '새콤하고 깔끔한 전통 매실주 기본 레시피',
    steps: [
      { title: '꼭지 제거 및 건조', description: '꼭지를 떼고 씻어 물기를 완전히 말립니다.' },
      { title: '숙성', description: '매실·설탕·35도 담금주를 넣고 밀봉합니다.', waitNote: '약 90일 후 건지기' },
    ],
    caution: '90~100일 전후로 열매를 건져내세요.',
    flavorProfile: { high: '깔끔하고 쨍합니다.', medium: '균형 잡힌 맛입니다.', low: '가볍고 상큼합니다.' },
  },
  {
    name: '모과',
    liquorName: '모과주',
    season: '10월 ~ 11월',
    recLiquorL: '2.0',
    recAbv: '35',
    recSugarKg: '0.2',
    bulkVolumePerKg: 1.1,
    moistureRate: 0.35,
    harvestDays: 120,
    summary: '황금빛 색감과 진한 모과 향의 담금주',
    steps: [
      { title: '편 썰기', description: '껍질째 씻어 말린 뒤 얇게 썹니다.' },
      { title: '숙성', description: '35도 담금주를 붓고 숙성합니다.', waitNote: '약 120일 후 건지기' },
    ],
    caution: '씨앗은 제거하는 편이 깔끔합니다.',
    flavorProfile: { high: '향이 매우 진합니다.', medium: '향긋하고 깊습니다.', low: '순한 모과주입니다.' },
  },
  {
    name: '무화과',
    liquorName: '무화과주',
    season: '8월 ~ 11월',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.65,
    harvestDays: 60,
    summary: '부드럽고 농밀한 단향의 담금주',
    steps: [
      { title: '손질', description: '젖은 키친타월로 닦고 반으로 가릅니다.' },
      { title: '숙성', description: '35도 담금주를 살살 붓습니다.', waitNote: '약 60일 후 건지기' },
    ],
    caution: '과육이 무르기 쉬우니 빠르게 거르세요.',
    flavorProfile: { high: '농밀하게 잡힙니다.', medium: '부드럽고 달콤합니다.', low: '디저트 와인 느낌입니다.' },
  },
  {
    name: '복분자',
    liquorName: '복분자주',
    season: '6월 ~ 7월',
    recLiquorL: '1.8',
    recAbv: '30',
    recSugarKg: '0.15',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.7,
    harvestDays: 60,
    summary: '짙은 루비빛과 산미가 살아나는 담금주',
    steps: [
      { title: '세척 및 건조', description: '빠르게 헹구고 물기를 뺍니다.' },
      { title: '숙성', description: '30도 이상 담금주를 붓습니다.', waitNote: '약 60일 후 건지기' },
    ],
    caution: '30도 이상 술을 사용하세요.',
    flavorProfile: { high: '묵직한 산미입니다.', medium: '새콤달콤합니다.', low: '진한 과실주입니다.' },
  },
  {
    name: '비파',
    liquorName: '비파주',
    season: '5월 말 ~ 6월',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.1',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.55,
    harvestDays: 120,
    summary: '은은한 과일 향이 우러나는 담금주',
    steps: [
      { title: '세척 및 건조', description: '솜털을 닦아내고 말립니다.' },
      { title: '숙성', description: '35도 담금주를 붓습니다.', waitNote: '약 120일 후 건지기' },
    ],
    caution: '3~4개월 뒤 열매를 건져내세요.',
    flavorProfile: { high: '우아한 향이 깊습니다.', medium: '부드럽습니다.', low: '산뜻합니다.' },
  },
  {
    name: '살구',
    liquorName: '살구주',
    season: '6월 중순 ~ 7월 초',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.15',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.6,
    harvestDays: 90,
    summary: '화사한 살구 향기의 담금주',
    steps: [
      { title: '세척 및 건조', description: '단단한 살구를 씻어 말립니다.' },
      { title: '숙성', description: '35도 담금주를 붓습니다.', waitNote: '약 90일 후 건지기' },
    ],
    caution: '완숙 무른 과일은 피하세요.',
    flavorProfile: { high: '선명합니다.', medium: '달콤새콤합니다.', low: '가볍습니다.' },
  },
  {
    name: '오디',
    liquorName: '오디주',
    season: '5월 말 ~ 6월 말',
    recLiquorL: '1.8',
    recAbv: '30',
    recSugarKg: '0.1',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.7,
    harvestDays: 60,
    summary: '검붉은 오디의 묵직한 단맛 담금주',
    steps: [
      { title: '손질', description: '꼭지를 다듬고 말립니다.' },
      { title: '숙성', description: '30도 이상 담금주를 붓습니다.', waitNote: '약 60일 후 건지기' },
    ],
    caution: '수분이 많으니 30도 이상을 권장합니다.',
    flavorProfile: { high: '진하게 숙성됩니다.', medium: '부드럽습니다.', low: '순합니다.' },
  },
  {
    name: '자두',
    liquorName: '자두주',
    season: '7월 ~ 8월',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.15',
    bulkVolumePerKg: 1.05,
    moistureRate: 0.7,
    harvestDays: 90,
    summary: '개운한 과즙 풍미의 담금주',
    steps: [
      { title: '세척 및 건조', description: '물기를 닦아 말립니다.' },
      { title: '숙성', description: '35도 이상 담금주를 붓습니다.', waitNote: '약 90일 후 건지기' },
    ],
    caution: '35도 이상 술을 사용하세요.',
    flavorProfile: { high: '뒷맛이 개운합니다.', medium: '화사합니다.', low: '가볍습니다.' },
  },
];

const formatDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getTodayString = () => formatDate(new Date());

const parseDateString = (dateStr: string): Date => {
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
};

const addDays = (dateStr: string, days: number): string => {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '날짜 형식 확인 필요';
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (isNaN(date.getTime())) return '날짜 형식 확인 필요';
  date.setDate(date.getDate() + days);
  return formatDate(date);
};

const getDPlusLabel = (fromDateStr: string, referenceDate: Date = new Date()): string => {
  if (!fromDateStr) return '비어 있음';
  const parts = fromDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '비어 있음';

  const fromMidnight = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );

  const diffDays = Math.floor(
    (todayMidnight.getTime() - fromMidnight.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) return `D${diffDays}`;
  return `D+${diffDays}`;
};

const getElapsedDaysLabel = (brewDateStr: string, referenceDate: Date = new Date()): string => {
  const parts = brewDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '날짜 확인 필요';
  const brewMidnight = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const diffDays = Math.floor(
    (todayMidnight.getTime() - brewMidnight.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return '오늘 담금 (0일째)';
  if (diffDays > 0) return `담근 지 ${diffDays}일째`;
  return `담금 예정일 ${Math.abs(diffDays)}일 전`;
};

const getTradNumberValue = (item: TraditionalJournalEntry, fallbackIndex = 0): number => {
  if (typeof item.seqNumber === 'number' && item.seqNumber > 0) {
    return item.seqNumber;
  }
  const match = (item.title || '').match(/#(\d+)/);
  return match ? parseInt(match[1], 10) : fallbackIndex + 1;
};

const getTradNumberTag = (item: TraditionalJournalEntry, fallbackIndex = 0): string => {
  return `#${getTradNumberValue(item, fallbackIndex)}`;
};

const formatTradHeading = (item: TraditionalJournalEntry, fallbackIndex = 0): string => {
  const tag = getTradNumberTag(item, fallbackIndex);
  const trimmedName = (item.liquorName || '').trim();
  return trimmedName ? `${tag} ${item.brewType} - ${trimmedName}` : `${tag} ${item.brewType}`;
};

const sortTradBySeqAsc = (list: TraditionalJournalEntry[]): TraditionalJournalEntry[] => {
  return [...list].sort((a, b) => {
    const seqA = getTradNumberValue(a, Number.MAX_SAFE_INTEGER);
    const seqB = getTradNumberValue(b, Number.MAX_SAFE_INTEGER);
    if (seqA !== seqB) return seqA - seqB;
    return a.id.localeCompare(b.id);
  });
};

const sortJournalsByBrewDateAsc = (list: JournalEntry[]): JournalEntry[] => {
  return [...list].sort((a, b) => {
    const cmp = a.brewDate.localeCompare(b.brewDate);
    if (cmp !== 0) return cmp;
    return a.id.localeCompare(b.id);
  });
};

const getBottleRecommendation = (
  fruitVolL: number,
  liquorVolL: number,
  sugarVolL: number
): { totalFillL: string; recommendation: string } => {
  const rawTotalL = fruitVolL + liquorVolL + sugarVolL;
  const requiredJarL = rawTotalL * 1.18;
  const standardJars = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 8, 10, 12, 15, 20];
  const matched = standardJars.find((size) => size >= requiredJarL);
  let recommendation = '';
  if (matched) {
    const nextIdx = standardJars.indexOf(matched) + 1;
    if (matched - rawTotalL < rawTotalL * 0.22 && nextIdx < standardJars.length) {
      recommendation = `${matched}L (여유 있게 담그려면 ${standardJars[nextIdx]}L) 유리병 권장`;
    } else {
      recommendation = `${matched}L 유리병 권장`;
    }
  } else {
    recommendation = `${Math.ceil(requiredJarL)}L 이상 대형 유리병 권장`;
  }
  return { totalFillL: rawTotalL.toFixed(2), recommendation };
};

const formatLiters = (val: number): string => {
  const rounded = Number(val.toFixed(2));
  return `${rounded}L`;
};

const normalizeBaseProcessMethod = (method?: ProcessMethodType): ProcessMethodType => {
  if (method && BASE_PROCESS_METHODS.includes(method)) return method;
  return '죽';
};

const buildTradRatioTable = (entry: {
  brewType?: BrewStageType;
  baseRiceKg: string;
  baseWaterL: string;
  nurukG: string;
  baseDate: string;
  baseRiceType: RiceType;
  baseProcessMethod?: ProcessMethodType;
  deotsuls: DeotsulInput[];
}) => {
  const baseRiceG = (parseFloat(entry.baseRiceKg) || 0) * 1000;
  const baseWaterL = parseFloat(entry.baseWaterL) || 0;
  const parsedNurukG = parseFloat(entry.nurukG);
  const baseNurukVal = !isNaN(parsedNurukG) && parsedNurukG > 0 ? parsedNurukG : 0;
  const baseMethod = normalizeBaseProcessMethod(entry.baseProcessMethod);

  const rows: Array<{
    step: string;
    grainG: number;
    waterL: number | null;
    nurukG: number | null;
    method: string;
  }> = [
    {
      step: `밑술 (${(entry.baseDate || '').slice(5)})`,
      grainG: Math.round(baseRiceG),
      waterL: Number(baseWaterL.toFixed(2)),
      nurukG: Math.round(baseNurukVal),
      method: `${baseMethod} (${entry.baseRiceType})`,
    },
  ];

  (entry.deotsuls || []).forEach((d, idx) => {
    const dGrainG = (parseFloat(d.riceKg) || 0) * 1000;
    const dWaterL = parseFloat(d.waterL) || 0;
    const methodLabel =
      idx === 0 && entry.brewType === '삼양주'
        ? d.processMethod || '고두밥'
        : '고두밥';
    rows.push({
      step: `덧술 ${idx + 1} (${(d.date || '').slice(5)})`,
      grainG: Math.round(dGrainG),
      waterL: dWaterL > 0 ? Number(dWaterL.toFixed(2)) : null,
      nurukG: null,
      method: `${methodLabel} (${d.riceType})`,
    });
  });

  const totalGrainG = rows.reduce((acc, r) => acc + r.grainG, 0);
  const totalWaterL = rows.reduce((acc, r) => acc + (r.waterL || 0), 0);
  const totalNurukG = rows.reduce((acc, r) => acc + (r.nurukG || 0), 0);

  const totalGrainKg = totalGrainG / 1000;
  const waterRatio = totalGrainKg > 0 ? (totalWaterL / totalGrainKg).toFixed(2) : '0.00';
  const nurukRatio = totalGrainG > 0 ? (totalNurukG / totalGrainG).toFixed(3) : '0.000';

  return { rows, totalGrainG, totalWaterL, totalNurukG, waterRatio, nurukRatio };
};

const getAutoVesselCapacityL = (cumulativeVolumeL: number): number => {
  if (cumulativeVolumeL <= 0) return 3;
  const matched = VESSEL_SIZES_L.find((size) => size * 0.8 >= cumulativeVolumeL);
  return matched ?? VESSEL_SIZES_L[VESSEL_SIZES_L.length - 1];
};

const getRiceBulkFactor = (method?: ProcessMethodType): number => {
  switch (method) {
    case '죽':
      return 0.7;
    case '범벅':
      return 0.9;
    case '백설기':
    case '구멍떡':
      return 1.15;
    case '고두밥':
    default:
      return 1.25;
  }
};

const computeVesselInfo = (
  entry: {
    brewType?: BrewStageType;
    baseRiceKg: string;
    baseWaterL: string;
    nurukG: string;
    baseProcessMethod?: ProcessMethodType;
    deotsuls: DeotsulInput[];
  },
  overrideCapacityL?: number
) => {
  const baseRiceFactor = getRiceBulkFactor(normalizeBaseProcessMethod(entry.baseProcessMethod));
  const baseRiceL = (parseFloat(entry.baseRiceKg) || 0) * baseRiceFactor;
  const baseWaterL = parseFloat(entry.baseWaterL) || 0;
  const nurukL = (parseFloat(entry.nurukG) || 0) * 0.0014;
  const deotsulL = (entry.deotsuls || []).reduce((acc, d, idx) => {
    const method =
      idx === 0 && entry.brewType === '삼양주'
        ? d.processMethod || '고두밥'
        : '고두밥';
    const rL = (parseFloat(d.riceKg) || 0) * getRiceBulkFactor(method);
    const wL = parseFloat(d.waterL) || 0;
    return acc + rL + wL;
  }, 0);

  const cumulativeVolumeL = Number((baseRiceL + baseWaterL + nurukL + deotsulL).toFixed(2));
  const autoCapacityL = getAutoVesselCapacityL(cumulativeVolumeL);
  const selectedCapacityL =
    typeof overrideCapacityL === 'number' && overrideCapacityL > 0
      ? overrideCapacityL
      : autoCapacityL;

  const fillRatioPct =
    selectedCapacityL > 0 ? Number(((cumulativeVolumeL / selectedCapacityL) * 100).toFixed(1)) : 0;
  const headroomPct = Number((100 - fillRatioPct).toFixed(1));
  const headroomL = Number((selectedCapacityL - cumulativeVolumeL).toFixed(2));

  const isNearLimit = fillRatioPct >= 75 && fillRatioPct <= 100;
  const isOver100 = fillRatioPct > 100;

  const warningText =
    cumulativeVolumeL <= 0
      ? `투입량 입력 시 80% 기준 자동 선택 (현재 ${autoCapacityL}L)`
      : isOver100
      ? `용량 초과 · ${autoCapacityL}L 이상 용기 권장`
      : isNearLimit
      ? `여유 공간 ${headroomPct}% · ${autoCapacityL}L 기준 적정`
      : '여유 공간 충분';

  return {
    cumulativeVolumeL,
    autoCapacityL,
    selectedCapacityL,
    fillRatioPct,
    headroomPct,
    headroomL,
    isNearLimit,
    isOver100,
    warningText,
    barWidthPct: Math.min(100, Math.max(0, fillRatioPct)),
  };
};

async function registerForNotificationsAsync() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('harvest-reminder', {
      name: '가양주노트 알림',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#2E5A36',
    });
  }
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === 'granted';
}

const makeDefaultDeotsul = (idx: number): DeotsulInput => ({
  riceType: '찹쌀',
  riceKg: '',
  waterL: '',
  date: addDays(getTodayString(), (idx + 1) * 2),
  processMethod: '고두밥',
});

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');

  const [recipePickerVisible, setRecipePickerVisible] = useState(false);
  const [selectedRecipeFruit, setSelectedRecipeFruit] = useState<FruitInfo | null>(null);
  const [tradRecipeModalVisible, setTradRecipeModalVisible] = useState(false);

  const [selectedFruit, setSelectedFruit] = useState<FruitInfo | null>(null);
  const [fruitDropdownOpen, setFruitDropdownOpen] = useState(false);
  const [fruitKg, setFruitKg] = useState('');
  const [liquorL, setLiquorL] = useState('');
  const [baseAbv, setBaseAbv] = useState('');
  const [sugarKg, setSugarKg] = useState('0');
  const [brewDate, setBrewDate] = useState(() => getTodayString());
  const [tipExpanded, setTipExpanded] = useState(false);

  const [tradBrewType, setTradBrewType] = useState<BrewStageType>('이양주');
  const [tradNuruk, setTradNuruk] = useState('');
  const [tradNurukG, setTradNurukG] = useState('');
  const [baseRiceType, setBaseRiceType] = useState<RiceType>('맵쌀');
  const [baseProcessMethod, setBaseProcessMethod] = useState<ProcessMethodType>('죽');
  const [baseRiceKg, setBaseRiceKg] = useState('');
  const [baseWaterL, setBaseWaterL] = useState('');
  const [baseDate, setBaseDate] = useState(() => getTodayString());
  const [harvestDate, setHarvestDate] = useState('');
  const [deotsul1, setDeotsul1] = useState<DeotsulInput>(() => makeDefaultDeotsul(0));
  const [deotsul2, setDeotsul2] = useState<DeotsulInput>(() => makeDefaultDeotsul(1));
  const [filterBase, setFilterBase] = useState(false);
  const [beopje, setBeopje] = useState(false);
  const [vesselCapacityL, setVesselCapacityL] = useState<number>(3);
  const [vesselManualOverride, setVesselManualOverride] = useState<boolean>(false);
  const [tradVesselTipExpanded, setTradVesselTipExpanded] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<PhotoPreviewState | null>(null);

  const [currentDateNow, setCurrentDateNow] = useState<Date>(() => new Date());

  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget | null>(null);
  const [calSelectedDateStr, setCalSelectedDateStr] = useState<string>(() => getTodayString());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const [menuOpen, setMenuOpen] = useState(false);
  const [damgeumSectionExpanded, setDamgeumSectionExpanded] = useState(false);
  const [tradSectionExpanded, setTradSectionExpanded] = useState(false);
  const [completedSectionExpanded, setCompletedSectionExpanded] = useState(false);
  const [completedTradExpanded, setCompletedTradExpanded] = useState(true);
  const [completedDamgeumExpanded, setCompletedDamgeumExpanded] = useState(true);
  const [expandedJournalIds, setExpandedJournalIds] = useState<Record<string, boolean>>({});
  const [expandedTradIds, setExpandedTradIds] = useState<Record<string, boolean>>({});
  const [expandedCompletedTradIds, setExpandedCompletedTradIds] = useState<Record<string, boolean>>({});
  const [expandedCompletedDamgeumIds, setExpandedCompletedDamgeumIds] = useState<Record<string, boolean>>({});
  const [seqDrafts, setSeqDrafts] = useState<Record<string, string>>({});
  const [popupSeqDraft, setPopupSeqDraft] = useState<string | null>(null);

  const [recipePopup, setRecipePopup] = useState<RecipePopupState>(null);
  const [editingTradDraft, setEditingTradDraft] = useState<TraditionalJournalEntry | null>(null);

  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [tradJournals, setTradJournals] = useState<TraditionalJournalEntry[]>([]);
  const [tradNextNumber, setTradNextNumber] = useState<number>(1);

  const [memoModalVisible, setMemoModalVisible] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [editingKind, setEditingKind] = useState<'damgeum' | 'trad'>('damgeum');
  const [editingLiquorLabel, setEditingLiquorLabel] = useState('');
  const [memoDraft, setMemoDraft] = useState('');

  const lastBackPressedRef = useRef<number>(0);
  const calcScrollRef = useRef<ScrollView>(null);
  const tradScrollRef = useRef<ScrollView>(null);
  const photoPagerRef = useRef<ScrollView>(null);

  const activeTradJournals = useMemo(
    () => sortTradBySeqAsc(tradJournals.filter((item) => !item.completed)),
    [tradJournals]
  );
  const completedTradJournals = useMemo(
    () => sortTradBySeqAsc(tradJournals.filter((item) => !!item.completed)),
    [tradJournals]
  );
  const activeDamgeumJournals = useMemo(
    () => journals.filter((item) => !item.completed),
    [journals]
  );
  const completedDamgeumJournals = useMemo(
    () => journals.filter((item) => !!item.completed),
    [journals]
  );

  const resetCalculatorDraft = useCallback(() => {
    setSelectedFruit(null);
    setFruitDropdownOpen(false);
    setFruitKg('');
    setLiquorL('');
    setBaseAbv('');
    setSugarKg('0');
    setBrewDate(getTodayString());
    setTipExpanded(false);
  }, []);

  const resetTraditionalDraft = useCallback(() => {
    const today = getTodayString();
    setTradBrewType('이양주');
    setTradNuruk('');
    setTradNurukG('');
    setBaseRiceType('맵쌀');
    setBaseProcessMethod('죽');
    setBaseRiceKg('');
    setBaseWaterL('');
    setBaseDate(today);
    setHarvestDate('');
    setDeotsul1({
      riceType: '찹쌀',
      riceKg: '',
      waterL: '',
      date: addDays(today, 2),
      processMethod: '고두밥',
    });
    setDeotsul2({
      riceType: '찹쌀',
      riceKg: '',
      waterL: '',
      date: addDays(today, 4),
      processMethod: '고두밥',
    });
    setFilterBase(false);
    setBeopje(false);
    setVesselCapacityL(3);
    setVesselManualOverride(false);
    setTradVesselTipExpanded(false);
  }, []);

  const activeDeotsuls = useMemo(() => {
    if (tradBrewType === '단양주') return [];
    if (tradBrewType === '이양주') return [deotsul1];
    return [deotsul1, deotsul2];
  }, [tradBrewType, deotsul1, deotsul2]);

  const isAged = Boolean(harvestDate && harvestDate.trim());

  const ratioTableData = useMemo(
    () =>
      buildTradRatioTable({
        brewType: tradBrewType,
        baseRiceKg,
        baseWaterL,
        nurukG: tradNurukG,
        baseDate,
        baseRiceType,
        baseProcessMethod,
        deotsuls: activeDeotsuls,
      }),
    [
      tradBrewType,
      baseRiceKg,
      baseWaterL,
      tradNurukG,
      baseDate,
      baseRiceType,
      baseProcessMethod,
      activeDeotsuls,
    ]
  );

  const baseVesselCalc = useMemo(
    () =>
      computeVesselInfo({
        brewType: tradBrewType,
        baseRiceKg,
        baseWaterL,
        nurukG: tradNurukG,
        baseProcessMethod,
        deotsuls: activeDeotsuls,
      }),
    [
      tradBrewType,
      baseRiceKg,
      baseWaterL,
      tradNurukG,
      baseProcessMethod,
      activeDeotsuls,
    ]
  );

  useEffect(() => {
    if (vesselManualOverride) {
      if (baseVesselCalc.cumulativeVolumeL > vesselCapacityL * 0.8) {
        setVesselCapacityL(baseVesselCalc.autoCapacityL);
        setVesselManualOverride(false);
      }
    } else {
      setVesselCapacityL(baseVesselCalc.autoCapacityL);
    }
  }, [
    baseVesselCalc.cumulativeVolumeL,
    baseVesselCalc.autoCapacityL,
    vesselManualOverride,
    vesselCapacityL,
  ]);

  const vesselInfo = useMemo(
    () =>
      computeVesselInfo(
        {
          brewType: tradBrewType,
          baseRiceKg,
          baseWaterL,
          nurukG: tradNurukG,
          baseProcessMethod,
          deotsuls: activeDeotsuls,
        },
        vesselCapacityL
      ),
    [
      tradBrewType,
      baseRiceKg,
      baseWaterL,
      tradNurukG,
      baseProcessMethod,
      activeDeotsuls,
      vesselCapacityL,
    ]
  );

  useEffect(() => {
    let prevState: AppStateStatus = AppState.currentState;
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (
        (prevState === 'background' || prevState === 'inactive') &&
        nextAppState === 'active'
      ) {
        setCurrentDateNow(new Date());
      }
      prevState = nextAppState;
    };

    const appStateSub = AppState.addEventListener('change', handleAppStateChange);
    return () => appStateSub.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const onBackPress = () => {
      Keyboard.dismiss();
      const now = Date.now();
      if (now - lastBackPressedRef.current < 2000) {
        resetCalculatorDraft();
        resetTraditionalDraft();
        AsyncStorage.multiRemove(DRAFT_KEYS)
          .catch(() => {})
          .finally(() => {
            BackHandler.exitApp();
          });
        return true;
      }
      lastBackPressedRef.current = now;
      ToastAndroid.show('뒤로가기를 한 번 더 누르면 종료됩니다', ToastAndroid.SHORT);
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [resetCalculatorDraft, resetTraditionalDraft]);

  useEffect(() => {
    const initAppData = async () => {
      try {
        setCurrentDateNow(new Date());
        await registerForNotificationsAsync();

        const currentSaved = await AsyncStorage.getItem(STORAGE_KEY);
        let mergedList: JournalEntry[] = currentSaved ? JSON.parse(currentSaved) : [];
        let migrated = false;

        for (const oldKey of LEGACY_KEYS) {
          const oldData = await AsyncStorage.getItem(oldKey);
          if (oldData) {
            const parsedOld: JournalEntry[] = JSON.parse(oldData);
            if (Array.isArray(parsedOld) && parsedOld.length > 0) {
              const existingIds = new Set(mergedList.map((item) => item.id));
              const uniqueOld = parsedOld.filter((item) => !existingIds.has(item.id));
              if (uniqueOld.length > 0) {
                mergedList = [...mergedList, ...uniqueOld];
                migrated = true;
              }
            }
          }
        }

        const normalizedList = mergedList.map((item) => ({
          ...item,
          alarmEnabled:
            typeof item.alarmEnabled === 'boolean'
              ? item.alarmEnabled
              : Boolean(item.notificationId),
          completed: Boolean(item.completed),
        }));

        const sortedList = sortJournalsByBrewDateAsc(normalizedList);
        if (migrated) {
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sortedList));
        }
        setJournals(sortedList);

        const tradSaved = await AsyncStorage.getItem(TRAD_STORAGE_KEY);
        let normalizedTrad: TraditionalJournalEntry[] = [];
        if (tradSaved) {
          const parsedTrad: TraditionalJournalEntry[] = JSON.parse(tradSaved);
          if (Array.isArray(parsedTrad)) {
            normalizedTrad = parsedTrad.map((item, idx) => {
              const autoVessel = computeVesselInfo(item);
              const parsedMatch = (item.title || '').match(/#(\d+)/);
              const seq =
                typeof item.seqNumber === 'number' && item.seqNumber > 0
                  ? item.seqNumber
                  : parsedMatch
                  ? parseInt(parsedMatch[1], 10)
                  : idx + 1;
              return {
                ...item,
                seqNumber: seq,
                title: `#${seq}`,
                liquorName: item.liquorName ?? '',
                baseProcessMethod: normalizeBaseProcessMethod(item.baseProcessMethod),
                vesselCapacityL: item.vesselCapacityL || autoVessel.autoCapacityL,
                photos: Array.isArray(item.photos) ? item.photos : [],
                completed: Boolean(item.completed),
              };
            });
            setTradJournals(sortTradBySeqAsc(normalizedTrad));
          }
        }

        const savedSeqRaw = await AsyncStorage.getItem(TRAD_SEQ_KEY);
        const maxExistingSeq = normalizedTrad.reduce(
          (maxVal, item) => Math.max(maxVal, item.seqNumber || 0),
          0
        );
        const parsedSavedSeq = savedSeqRaw ? parseInt(savedSeqRaw, 10) : 0;
        const nextSeq = Math.max(parsedSavedSeq, maxExistingSeq + 1, 1);
        setTradNextNumber(nextSeq);
      } catch (e) {
        console.error('숙성일지 불러오기 실패:', e);
      }
    };
    initAppData();
  }, []);

  const persistTradSeq = async (nextSeq: number) => {
    const safeSeq = Math.max(1, nextSeq);
    setTradNextNumber(safeSeq);
    await AsyncStorage.setItem(TRAD_SEQ_KEY, String(safeSeq));
  };

  const handlePickPopupPhoto = async (source: 'library' | 'camera') => {
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        Alert.alert(
          source === 'camera' ? '카메라 권한 필요' : '갤러리 권한 필요',
          '휴대폰 설정 > 앱 > 권한에서 허용해 주세요.'
        );
        return;
      }

      const pickerAny = ImagePicker as unknown as {
        MediaType?: { Images?: unknown };
        MediaTypeOptions?: { Images?: unknown };
      };
      const mediaTypes = (pickerAny.MediaType?.Images ??
        pickerAny.MediaTypeOptions?.Images) as ImagePicker.MediaType[];

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes,
        quality: 0.8,
        allowsEditing: false,
      };

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const newPhoto: BrewPhotoEntry = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        uri: asset.uri,
        date: getTodayString(),
        note: '',
      };

      setEditingTradDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          photos: [newPhoto, ...(prev.photos || [])],
        };
      });
    } catch (e: unknown) {
      const detail =
        e instanceof Error ? e.message : typeof e === 'string' ? e : '알 수 없는 오류';
      Alert.alert('사진 추가 실패', `원인: ${detail}`);
    }
  };

  const handleDeletePopupPhoto = (photoId: string) => {
    setEditingTradDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        photos: (prev.photos || []).filter((p) => p.id !== photoId),
      };
    });
    setPhotoPreview((prev) => {
      if (!prev) return null;
      const nextPhotos = prev.photos.filter((p) => p.id !== photoId);
      if (nextPhotos.length === 0) return null;
      return {
        photos: nextPhotos,
        index: Math.min(prev.index, nextPhotos.length - 1),
      };
    });
  };

  const goToPhotoIndex = useCallback((nextIndex: number) => {
    setPhotoPreview((prev) => {
      if (!prev || prev.photos.length === 0) return prev;
      const wrapped = (nextIndex + prev.photos.length) % prev.photos.length;
      requestAnimationFrame(() => {
        photoPagerRef.current?.scrollTo({
          x: wrapped * PHOTO_STAGE_WIDTH,
          animated: true,
        });
      });
      return { ...prev, index: wrapped };
    });
  }, []);

  const openCalendarForTarget = (target: CalendarTarget, currentVal?: string) => {
    Keyboard.dismiss();
    const baseStr = currentVal && currentVal.trim() ? currentVal : getTodayString();
    const base = parseDateString(baseStr);
    setCalSelectedDateStr(baseStr);
    setCalYear(base.getFullYear());
    setCalMonth(base.getMonth());
    setCalendarTarget(target);
  };

  const openTradPopup = (item: TraditionalJournalEntry) => {
    const normalizedDeotsuls: DeotsulInput[] = [0, 1].map((idx) => {
      const existing = item.deotsuls?.[idx];
      return existing
        ? { ...existing, processMethod: existing.processMethod || '고두밥' }
        : {
            riceType: '찹쌀',
            riceKg: '0',
            waterL: '0',
            date: addDays(item.baseDate || getTodayString(), (idx + 1) * 2),
            processMethod: '고두밥',
          };
    });

    const autoVessel = computeVesselInfo(item);
    const seq = getTradNumberValue(item);
    setPopupSeqDraft(null);
    setEditingTradDraft({
      ...item,
      seqNumber: seq,
      title: `#${seq}`,
      liquorName: item.liquorName ?? '',
      baseProcessMethod: normalizeBaseProcessMethod(item.baseProcessMethod),
      vesselCapacityL: item.vesselCapacityL || autoVessel.autoCapacityL,
      photos: Array.isArray(item.photos) ? item.photos : [],
      deotsuls: normalizedDeotsuls,
      completed: Boolean(item.completed),
    });
    setRecipePopup({ kind: 'trad', item });
  };

  const handleChangePopupBrewType = (nextType: BrewStageType) => {
    setEditingTradDraft((prev) => {
      if (!prev) return prev;
      const neededCount = nextType === '단양주' ? 0 : nextType === '이양주' ? 1 : 2;
      const nextDeotsuls = [...(prev.deotsuls || [])];
      while (nextDeotsuls.length < 2) {
        nextDeotsuls.push({
          riceType: '찹쌀',
          riceKg: '0',
          waterL: '0',
          date: addDays(prev.baseDate || getTodayString(), (nextDeotsuls.length + 1) * 2),
          processMethod: '고두밥',
        });
      }
      return {
        ...prev,
        brewType: nextType,
        deotsuls: nextDeotsuls.slice(0, Math.max(neededCount, 2)),
      };
    });
  };

  const buildCleanedTradEntry = (draft: TraditionalJournalEntry): TraditionalJournalEntry => {
    const neededCount =
      draft.brewType === '단양주' ? 0 : draft.brewType === '이양주' ? 1 : 2;

    const slicedDeotsuls = (draft.deotsuls || []).slice(0, neededCount).map((d, idx) => ({
      ...d,
      riceKg: (d.riceKg || '').trim() || '0',
      waterL: (d.waterL || '').trim() || '0',
      processMethod:
        idx === 0 && draft.brewType === '삼양주' ? d.processMethod || '고두밥' : '고두밥',
    }));

    const normalizedBaseMethod = normalizeBaseProcessMethod(draft.baseProcessMethod);

    const autoVessel = computeVesselInfo({
      brewType: draft.brewType,
      baseRiceKg: draft.baseRiceKg,
      baseWaterL: draft.baseWaterL,
      nurukG: draft.nurukG,
      baseProcessMethod: normalizedBaseMethod,
      deotsuls: slicedDeotsuls,
    });

    const seq = getTradNumberValue(draft);

    return {
      ...draft,
      seqNumber: seq,
      title: `#${seq}`,
      liquorName: (draft.liquorName || '').trim(),
      nuruk: (draft.nuruk || '').trim() || '미입력',
      nurukG: (draft.nurukG || '').trim() || '0',
      baseProcessMethod: normalizedBaseMethod,
      baseRiceKg: (draft.baseRiceKg || '').trim() || '0',
      baseWaterL: (draft.baseWaterL || '').trim() || '0',
      vesselCapacityL: draft.vesselCapacityL || autoVessel.autoCapacityL,
      photos: Array.isArray(draft.photos) ? itemPhotosSafe(draft.photos) : [],
      deotsuls: slicedDeotsuls,
      completed: Boolean(draft.completed),
    };
  };

  const itemPhotosSafe = (photos: BrewPhotoEntry[]) => photos;

  const handleSavePopupTradEdit = async () => {
    if (!editingTradDraft) return;
    Keyboard.dismiss();

    const popupNum =
      popupSeqDraft !== null
        ? Math.max(
            1,
            parseInt(popupSeqDraft.replace(/[^0-9]/g, '') || '0', 10) ||
              getTradNumberValue(editingTradDraft)
          )
        : getTradNumberValue(editingTradDraft);

    const cleanedEntry = buildCleanedTradEntry({
      ...editingTradDraft,
      seqNumber: popupNum,
      title: `#${popupNum}`,
    });

    const updated = sortTradBySeqAsc(
      tradJournals.map((entry) => (entry.id === cleanedEntry.id ? cleanedEntry : entry))
    );
    setTradJournals(updated);
    await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));

    if ((cleanedEntry.seqNumber || 0) >= tradNextNumber) {
      await persistTradSeq((cleanedEntry.seqNumber || 0) + 1);
    }

    setPopupSeqDraft(null);
    setEditingTradDraft(null);
    setRecipePopup(null);
    Alert.alert('저장 완료', `${formatTradHeading(cleanedEntry)} 내용이 저장되었습니다.`);
  };

  const handleCompleteFromPopup = async () => {
    if (!recipePopup) return;
    Keyboard.dismiss();

    if (recipePopup.kind === 'trad' && editingTradDraft) {
      const popupNum =
        popupSeqDraft !== null
          ? Math.max(
              1,
              parseInt(popupSeqDraft.replace(/[^0-9]/g, '') || '0', 10) ||
                getTradNumberValue(editingTradDraft)
            )
          : getTradNumberValue(editingTradDraft);

      const cleanedEntry = buildCleanedTradEntry({
        ...editingTradDraft,
        seqNumber: popupNum,
        title: `#${popupNum}`,
        completed: true,
      });
      const updated = sortTradBySeqAsc(
        tradJournals.map((entry) => (entry.id === cleanedEntry.id ? cleanedEntry : entry))
      );
      setTradJournals(updated);
      await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));
      setPopupSeqDraft(null);
      setEditingTradDraft(null);
      setRecipePopup(null);
      setCompletedSectionExpanded(true);
      setCompletedTradExpanded(true);
      Alert.alert('완료 이동', `${formatTradHeading(cleanedEntry)} 항목이 완료 목록으로 이동했습니다.`);
      return;
    }

    if (recipePopup.kind === 'damgeum') {
      const targetId = recipePopup.item.id;
      if (recipePopup.item.notificationId) {
        try {
          await Notifications.cancelScheduledNotificationAsync(recipePopup.item.notificationId);
        } catch (e) {}
      }
      const updated = journals.map((item) =>
        item.id === targetId
          ? { ...item, completed: true, alarmEnabled: false, notificationId: undefined }
          : item
      );
      setJournals(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setRecipePopup(null);
      setCompletedSectionExpanded(true);
      setCompletedDamgeumExpanded(true);
      Alert.alert('완료 이동', `${recipePopup.item.liquorName} 항목이 완료 목록으로 이동했습니다.`);
    }
  };

  const handleRestoreTradFromCompleted = async (item: TraditionalJournalEntry) => {
    const updated = sortTradBySeqAsc(
      tradJournals.map((entry) => (entry.id === item.id ? { ...entry, completed: false } : entry))
    );
    setTradJournals(updated);
    await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));
    setTradSectionExpanded(true);
    Alert.alert('복구 완료', `${formatTradHeading(item)} 항목이 전통주 목록으로 복구되었습니다.`);
  };

  const handleRestoreDamgeumFromCompleted = async (item: JournalEntry) => {
    const updated = journals.map((entry) =>
      entry.id === item.id ? { ...entry, completed: false } : entry
    );
    setJournals(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setDamgeumSectionExpanded(true);
    Alert.alert('복구 완료', `${item.liquorName} 항목이 담금주 목록으로 복구되었습니다.`);
  };

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [calYear, calMonth]);

  const scheduleHarvestNotification = async (
    liquorName: string,
    harvestDateStr: string
  ): Promise<string | undefined> => {
    try {
      const hasPermission = await registerForNotificationsAsync();
      if (!hasPermission) return undefined;
      const parts = harvestDateStr.split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return undefined;
      const triggerDate = new Date(parts[0], parts[1] - 1, parts[2], 9, 0, 0);
      if (triggerDate.getTime() <= Date.now()) return undefined;
      return await Notifications.scheduleNotificationAsync({
        content: {
          title: `🍶 ${liquorName} 과일 건지는 날입니다!`,
          body: `오늘(${harvestDateStr})은 숙성 중인 ${liquorName}의 과일을 걸러내는 추천일입니다.`,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: 'harvest-reminder',
        },
      });
    } catch (e) {
      return undefined;
    }
  };

  const handleApplyPickedDate = async (pickedDateStr: string) => {
    if (!calendarTarget) return;

    if (calendarTarget.mode === 'brew') {
      setBrewDate(pickedDateStr);
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'trad_base') {
      setBaseDate(pickedDateStr);
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'trad_harvest') {
      setHarvestDate(pickedDateStr);
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'popup_photo_entry') {
      const photoId = calendarTarget.photoId;
      setEditingTradDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          photos: (prev.photos || []).map((p) =>
            p.id === photoId ? { ...p, date: pickedDateStr } : p
          ),
        };
      });
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'popup_trad_base') {
      setEditingTradDraft((prev) => (prev ? { ...prev, baseDate: pickedDateStr } : prev));
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'popup_trad_deotsul') {
      const idx = calendarTarget.index;
      setEditingTradDraft((prev) => {
        if (!prev) return prev;
        const next = [...(prev.deotsuls || [])];
        if (!next[idx]) return prev;
        next[idx] = { ...next[idx], date: pickedDateStr };
        return { ...prev, deotsuls: next };
      });
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'trad_deotsul_journal') {
      const { journalId, index } = calendarTarget;
      const updatedTrad = tradJournals.map((entry) => {
        if (entry.id !== journalId) return entry;
        const nextDeotsuls = [...(entry.deotsuls || [])];
        while (nextDeotsuls.length <= index) {
          nextDeotsuls.push({
            riceType: '찹쌀',
            riceKg: '0',
            waterL: '0',
            date: pickedDateStr,
            processMethod: '고두밥',
          });
        }
        nextDeotsuls[index] = { ...nextDeotsuls[index], date: pickedDateStr };
        return { ...entry, deotsuls: nextDeotsuls };
      });
      setTradJournals(updatedTrad);
      await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updatedTrad));
      setEditingTradDraft((prev) => {
        if (!prev || prev.id !== journalId) return prev;
        const nextDeotsuls = [...(prev.deotsuls || [])];
        if (nextDeotsuls[index]) {
          nextDeotsuls[index] = { ...nextDeotsuls[index], date: pickedDateStr };
        }
        return { ...prev, deotsuls: nextDeotsuls };
      });
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'trad_harvest_journal') {
      setEditingTradDraft((prev) =>
        prev && prev.id === calendarTarget.journalId
          ? { ...prev, harvestDate: pickedDateStr }
          : prev
      );
      const updatedTrad = tradJournals.map((entry) =>
        entry.id === calendarTarget.journalId ? { ...entry, harvestDate: pickedDateStr } : entry
      );
      setTradJournals(updatedTrad);
      await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updatedTrad));
      setRecipePopup((prev) =>
        prev?.kind === 'trad' && prev.item.id === calendarTarget.journalId
          ? { kind: 'trad', item: { ...prev.item, harvestDate: pickedDateStr } }
          : prev
      );
      setCalendarTarget(null);
      return;
    }
    if (calendarTarget.mode === 'trad_deotsul') {
      if (calendarTarget.index === 0) {
        setDeotsul1((prev) => ({ ...prev, date: pickedDateStr }));
      } else {
        setDeotsul2((prev) => ({ ...prev, date: pickedDateStr }));
      }
      setCalendarTarget(null);
      return;
    }

    const targetJournal = journals.find((j) => j.id === calendarTarget.journalId);
    if (!targetJournal) {
      setCalendarTarget(null);
      return;
    }

    if (targetJournal.notificationId) {
      try {
        await Notifications.cancelScheduledNotificationAsync(targetJournal.notificationId);
      } catch (e) {}
    }

    const isAlarmOn = targetJournal.alarmEnabled ?? Boolean(targetJournal.notificationId);
    let nextNotifId: string | undefined;
    if (isAlarmOn) {
      nextNotifId = await scheduleHarvestNotification(targetJournal.liquorName, pickedDateStr);
    }

    const updated = journals.map((item) =>
      item.id === targetJournal.id
        ? { ...item, harvestDate: pickedDateStr, notificationId: nextNotifId }
        : item
    );
    setJournals(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setCalendarTarget(null);
  };

  const handleToggleItemAlarm = async (target: JournalEntry) => {
    const currentlyActive = target.alarmEnabled ?? Boolean(target.notificationId);

    if (currentlyActive) {
      if (target.notificationId) {
        try {
          await Notifications.cancelScheduledNotificationAsync(target.notificationId);
        } catch (e) {}
      }
      const updated = journals.map((item) =>
        item.id === target.id ? { ...item, alarmEnabled: false, notificationId: undefined } : item
      );
      setJournals(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } else {
      const granted = await registerForNotificationsAsync();
      if (!granted) {
        Alert.alert('알림 권한 필요', '휴대폰 설정에서 가양주노트 알림 권한을 허용해 주세요.');
        return;
      }
      const newNotifId = await scheduleHarvestNotification(target.liquorName, target.harvestDate);
      const updated = journals.map((item) =>
        item.id === target.id ? { ...item, alarmEnabled: true, notificationId: newNotifId } : item
      );
      setJournals(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      if (!newNotifId) {
        Alert.alert(
          '알림 활성화',
          '종 모양 알림이 켜졌습니다. (건지는 날 오전 9시가 지난 날짜는 실제 발송되지 않습니다.)'
        );
      }
    }
  };

  const handleUpdateTradLiquorName = async (journalId: string, nextName: string) => {
    const updated = tradJournals.map((entry) =>
      entry.id === journalId ? { ...entry, liquorName: nextName } : entry
    );
    setTradJournals(updated);
    setEditingTradDraft((prev) =>
      prev && prev.id === journalId ? { ...prev, liquorName: nextName } : prev
    );
    setRecipePopup((prev) =>
      prev?.kind === 'trad' && prev.item.id === journalId
        ? { kind: 'trad', item: { ...prev.item, liquorName: nextName } }
        : prev
    );
    try {
      await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('전통주 이름 저장 실패:', e);
    }
  };

  const handleUpdateTradSeqNumber = async (journalId: string, rawText: string) => {
    const digitsOnly = rawText.replace(/[^0-9]/g, '');
    const parsedNum = digitsOnly ? parseInt(digitsOnly, 10) : 0;

    const updated = sortTradBySeqAsc(
      tradJournals.map((entry) => {
        if (entry.id !== journalId) return entry;
        const nextSeq = parsedNum > 0 ? parsedNum : entry.seqNumber || 1;
        return {
          ...entry,
          seqNumber: nextSeq,
          title: `#${nextSeq}`,
        };
      })
    );

    setTradJournals(updated);
    setEditingTradDraft((prev) => {
      if (!prev || prev.id !== journalId) return prev;
      const nextSeq = parsedNum > 0 ? parsedNum : prev.seqNumber || 1;
      return { ...prev, seqNumber: nextSeq, title: `#${nextSeq}` };
    });

    try {
      await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));
      if (parsedNum >= tradNextNumber) {
        await persistTradSeq(parsedNum + 1);
      }
    } catch (e) {
      console.error('전통주 번호 수정 실패:', e);
    }
  };

  const commitTradSeqDraft = async (journalId: string, fallbackNum: number) => {
    const raw = (seqDrafts[journalId] ?? String(fallbackNum)).replace(/[^0-9]/g, '');
    const nextNum = raw ? Math.max(1, parseInt(raw, 10)) : fallbackNum;

    setSeqDrafts((prev) => {
      const copy = { ...prev };
      delete copy[journalId];
      return copy;
    });

    await handleUpdateTradSeqNumber(journalId, String(nextNum));
  };

  const commitPopupSeqDraft = () => {
    if (!editingTradDraft) return;
    const raw = (popupSeqDraft ?? String(getTradNumberValue(editingTradDraft))).replace(
      /[^0-9]/g,
      ''
    );
    const nextNum = raw ? Math.max(1, parseInt(raw, 10)) : getTradNumberValue(editingTradDraft);
    setPopupSeqDraft(null);
    setEditingTradDraft((prev) =>
      prev ? { ...prev, seqNumber: nextNum, title: `#${nextNum}` } : prev
    );
  };

  const calcResult = useMemo(() => {
    const fKg = parseFloat(fruitKg) || 0;
    const lL = parseFloat(liquorL) || 0;
    const abv = parseFloat(baseAbv) || 0;
    const sKg = parseFloat(sugarKg) || 0;

    const moistureRate = selectedFruit ? selectedFruit.moistureRate : 0.5;
    const bulkRate = selectedFruit ? selectedFruit.bulkVolumePerKg : 1.15;

    const pureAlcohol = lL * (abv / 100);
    const extractedWater = fKg * moistureRate;
    const sugarVolume = sKg * 0.62;

    const finalVolume = lL + extractedWater + sugarVolume;
    const finalAbvNum = finalVolume > 0 ? (pureAlcohol / finalVolume) * 100 : 0;

    const fruitActualVolume = fKg * bulkRate;
    const jarInfo = getBottleRecommendation(fruitActualVolume, lL, sugarVolume);

    let baseFlavor = selectedFruit
      ? selectedFruit.flavorProfile.medium
      : '과일을 선택하면 해당 과일의 향과 숙성 특성이 반영됩니다.';
    if (selectedFruit) {
      if (abv >= 35) baseFlavor = selectedFruit.flavorProfile.high;
      else if (abv < 25) baseFlavor = selectedFruit.flavorProfile.low;
    }

    const sugarRatioToFruit = fKg > 0 ? sKg / fKg : 0;
    let sugarFlavorNote = '';
    if (sKg <= 0) {
      sugarFlavorNote = '설탕을 넣지 않은 무가당 레시피로 깔끔하고 드라이합니다.';
    } else if (sugarRatioToFruit <= 0.15) {
      sugarFlavorNote = `과일 대비 약 ${Math.round(sugarRatioToFruit * 100)}%의 소량 설탕이 들어가 부드럽습니다.`;
    } else if (sugarRatioToFruit <= 0.35) {
      sugarFlavorNote = `과일 대비 약 ${Math.round(sugarRatioToFruit * 100)}%의 설탕으로 균형이 잡힙니다.`;
    } else {
      sugarFlavorNote = `설탕 비율(${Math.round(sugarRatioToFruit * 100)}%)이 높아 달콤한 리큐르 스타일입니다.`;
    }

    const harvestDays = selectedFruit ? selectedFruit.harvestDays : 90;
    return {
      finalAbv: finalAbvNum.toFixed(1),
      finalVolume: finalVolume.toFixed(2),
      fruitActualVolume: fruitActualVolume.toFixed(2),
      sugarVolume: sugarVolume.toFixed(2),
      totalFillL: jarInfo.totalFillL,
      bottleRecommendation: jarInfo.recommendation,
      expectedTaste: `${baseFlavor}\n\n${sugarFlavorNote}`,
      cautionText: selectedFruit ? `• ${selectedFruit.caution}` : '',
      harvestDate: addDays(brewDate, harvestDays),
      harvestDays,
    };
  }, [fruitKg, liquorL, baseAbv, sugarKg, selectedFruit, brewDate]);

  const handleSaveJournal = async () => {
    Keyboard.dismiss();
    if (!selectedFruit) {
      Alert.alert('알림', '과일 종류를 먼저 선택해 주세요.');
      return;
    }
    const notificationId = await scheduleHarvestNotification(
      selectedFruit.liquorName,
      calcResult.harvestDate
    );
    const newEntry: JournalEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      liquorName: selectedFruit.liquorName,
      fruitName: selectedFruit.name,
      brewDate: brewDate.trim(),
      harvestDate: calcResult.harvestDate,
      baseAbv: parseFloat(baseAbv) || 0,
      expectedAbv: calcResult.finalAbv,
      expectedVolume: calcResult.finalVolume,
      fruitKg: fruitKg || '0',
      liquorL: liquorL || '0',
      sugarKg: sugarKg || '0',
      memo: '',
      alarmEnabled: true,
      notificationId,
      completed: false,
    };
    const updated = sortJournalsByBrewDateAsc([...journals, newEntry]);
    setJournals(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    Alert.alert('저장 완료', `${newEntry.liquorName} 기록이 담금주 숙성일지에 저장되었습니다.`);
  };

  const handleSaveTraditionalJournal = async () => {
    Keyboard.dismiss();
    const assignedSeq = tradNextNumber;
    const savedNurukG = tradNurukG.trim() || '0';
    const normalizedBaseMethod = normalizeBaseProcessMethod(baseProcessMethod);

    const newEntry: TraditionalJournalEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `#${assignedSeq}`,
      seqNumber: assignedSeq,
      liquorName: '',
      brewType: tradBrewType,
      nuruk: tradNuruk.trim() || '미입력',
      nurukG: savedNurukG,
      baseRiceType,
      baseProcessMethod: normalizedBaseMethod,
      baseRiceKg: baseRiceKg || '0',
      baseWaterL: baseWaterL || '0',
      baseDate,
      harvestDate,
      deotsuls: activeDeotsuls.map((d, idx) => ({
        ...d,
        processMethod:
          idx === 0 && tradBrewType === '삼양주' ? d.processMethod || '고두밥' : '고두밥',
      })),
      filterBase,
      beopje,
      vesselCapacityL,
      photos: [],
      memo: '',
      completed: false,
    };

    const updated = sortTradBySeqAsc([...tradJournals, newEntry]);
    setTradJournals(updated);
    await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));
    await persistTradSeq(assignedSeq + 1);
    setTradSectionExpanded(false);
    Alert.alert('저장 완료', `#${assignedSeq} 기록이 저장되었습니다. 메뉴(☰)에서 확인하세요.`);
  };

  const handleDeleteTradJournal = (item: TraditionalJournalEntry) => {
    const label = formatTradHeading(item);
    Alert.alert('기록 삭제', `${label} 기록을 삭제할까요? (기존 번호는 유지됩니다)`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          const filtered = tradJournals.filter((j) => j.id !== item.id);
          setTradJournals(filtered);
          await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(filtered));
        },
      },
    ]);
  };

  const handleDeleteJournal = (item: JournalEntry) => {
    Alert.alert('기록 삭제', '이 숙성일지 기록과 예약된 알림을 삭제할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          if (item.notificationId) {
            try {
              await Notifications.cancelScheduledNotificationAsync(item.notificationId);
            } catch (e) {}
          }
          const updated = journals.filter((j) => j.id !== item.id);
          setJournals(updated);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        },
      },
    ]);
  };

  const handleSaveMemo = async () => {
    if (!editingJournalId) return;
    if (editingKind === 'damgeum') {
      const updated = journals.map((item) =>
        item.id === editingJournalId ? { ...item, memo: memoDraft.trim() } : item
      );
      setJournals(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } else {
      const updated = tradJournals.map((item) =>
        item.id === editingJournalId ? { ...item, memo: memoDraft.trim() } : item
      );
      setTradJournals(updated);
      await AsyncStorage.setItem(TRAD_STORAGE_KEY, JSON.stringify(updated));
    }
    setMemoModalVisible(false);
    setEditingJournalId(null);
  };

  const fruitLabelName = selectedFruit ? selectedFruit.name : '과일 미선택';

  const popupTradRatio = useMemo(() => {
    if (recipePopup?.kind !== 'trad') return null;
    const source = editingTradDraft ?? recipePopup.item;
    const activeCount =
      source.brewType === '단양주' ? 0 : source.brewType === '이양주' ? 1 : 2;
    return buildTradRatioTable({
      ...source,
      deotsuls: (source.deotsuls || []).slice(0, activeCount),
    });
  }, [recipePopup, editingTradDraft]);

  const calendarCaptionText = useMemo(() => {
    if (!calendarTarget) return '날짜 선택';
    if (calendarTarget.mode === 'harvest') return `${calendarTarget.liquorName} · 과일 건지는 날 변경`;
    if (calendarTarget.mode === 'trad_harvest_journal') {
      return `${calendarTarget.title} · 채주 날짜 변경`;
    }
    if (calendarTarget.mode === 'trad_deotsul_journal') {
      return `${calendarTarget.title} · 덧술 ${calendarTarget.index + 1} 날짜 변경`;
    }
    if (calendarTarget.mode === 'popup_photo_entry') return '사진기록 날짜 선택';
    if (calendarTarget.mode === 'popup_trad_base') return `${calendarTarget.title} · 밑술 날짜 변경`;
    if (calendarTarget.mode === 'popup_trad_deotsul') {
      return `${calendarTarget.title} · 덧술 ${calendarTarget.index + 1} 날짜 선택`;
    }
    if (calendarTarget.mode === 'trad_base') return '밑술 날짜 변경';
    if (calendarTarget.mode === 'trad_deotsul') return `덧술 ${calendarTarget.index + 1} 날짜 선택`;
    if (calendarTarget.mode === 'trad_harvest') return '채주 날짜 변경';
    return '날짜 선택';
  }, [calendarTarget]);

  const renderFermentationStatus = (hasHarvestDate: boolean, compact = false) => (
    <Text style={[styles.statusLabelBlack, compact && styles.statusLabelCompact]}>
      <Text style={hasHarvestDate ? styles.dotAged : styles.dotBrewing}>
        {hasHarvestDate ? '●' : '○'}
      </Text>
      {hasHarvestDate ? '숙성중' : '양조중'}
    </Text>
  );

  const completedTotalCount = completedTradJournals.length + completedDamgeumJournals.length;
  const currentPreviewPhoto =
    photoPreview && photoPreview.photos.length > 0
      ? photoPreview.photos[photoPreview.index] ?? photoPreview.photos[0]
      : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F6F7F4" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => {
            Keyboard.dismiss();
            setCurrentDateNow(new Date());
            setRecipePopup(null);
            setEditingTradDraft(null);
            setPopupSeqDraft(null);
            setTradSectionExpanded(false);
            setDamgeumSectionExpanded(false);
            setCompletedSectionExpanded(false);
            setExpandedTradIds({});
            setExpandedJournalIds({});
            setExpandedCompletedTradIds({});
            setExpandedCompletedDamgeumIds({});
            setMenuOpen(true);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {activeTab === 'calculator' ? '가양주노트 · 담금주' : '가양주노트 · 전통주'}
        </Text>
        <TouchableOpacity
          style={styles.recipeQuickBtn}
          onPress={() => {
            Keyboard.dismiss();
            if (activeTab === 'calculator') {
              setRecipePickerVisible(true);
            } else {
              setTradRecipeModalVisible(true);
            }
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.recipeQuickText}>📖</Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'calculator' ? (
        <ScrollView
          ref={calcScrollRef}
          style={styles.container}
          contentContainerStyle={styles.contentContainer}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.resultCard}>
            <View style={styles.resultRow}>
              <View style={styles.resultBox}>
                <Text style={styles.resultLabel}>예상 최종 도수</Text>
                <Text style={styles.resultValue}>{calcResult.finalAbv}%</Text>
              </View>
              <View style={styles.resultDivider} />
              <View style={styles.resultBox}>
                <Text style={styles.resultLabel}>예상 최종량</Text>
                <Text style={styles.resultValue}>{calcResult.finalVolume}L</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.tipToggleBtn}
              onPress={() => setTipExpanded(!tipExpanded)}
              activeOpacity={0.8}
            >
              <Text style={styles.tipToggleText}>
                💡 담금주 팁 (병 권장 · 예상 맛 · 주의점) {tipExpanded ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>

            {tipExpanded && (
              <View style={styles.tipContentBox}>
                <Text style={styles.tipSectionTitle}>🫙 담금주병 권장</Text>
                <Text style={styles.tipSectionText}>
                  • 차지하는 총 부피: 약 {calcResult.totalFillL}L{'\n'}• 추천 병 크기:{' '}
                  {calcResult.bottleRecommendation}
                </Text>
                <Text style={[styles.tipSectionTitle, { marginTop: 10 }]}>
                  🥂 예상되는 맛 ({fruitLabelName})
                </Text>
                <Text style={styles.tipSectionText}>{calcResult.expectedTaste}</Text>
                {calcResult.cautionText ? (
                  <View style={styles.cautionBox}>
                    <Text style={styles.cautionTitle}>⚠️ 주의점</Text>
                    <Text style={styles.cautionText}>{calcResult.cautionText}</Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>과일 종류 선택</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setFruitDropdownOpen(!fruitDropdownOpen)}
            >
              <View>
                <Text
                  style={[
                    styles.dropdownButtonText,
                    !selectedFruit && styles.placeholderDropdownText,
                  ]}
                >
                  {selectedFruit ? selectedFruit.name : '과일을 선택해 주세요'}
                </Text>
                <Text style={styles.selectedSeasonText}>
                  {selectedFruit ? `제철: ${selectedFruit.season}` : '선택 시 추천값 자동 입력'}
                </Text>
              </View>
              <Text style={styles.dropdownArrow}>{fruitDropdownOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {fruitDropdownOpen && (
              <View style={styles.dropdownList}>
                {FRUITS.map((fruit) => (
                  <TouchableOpacity
                    key={fruit.name}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedFruit(fruit);
                      setFruitKg('1.0');
                      setLiquorL(fruit.recLiquorL);
                      setBaseAbv(fruit.recAbv);
                      setSugarKg(fruit.recSugarKg);
                      setFruitDropdownOpen(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{fruit.name}</Text>
                    <Text style={styles.dropdownItemSub}>
                      {fruit.recLiquorL}L / {fruit.recAbv}도
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.inputLabel}>과일 무게 (kg)</Text>
            <View style={styles.inputWithUnit}>
              <TextInput
                style={styles.textInput}
                keyboardType="decimal-pad"
                value={fruitKg}
                onChangeText={setFruitKg}
              />
              <Text style={styles.unitText}>kg</Text>
            </View>

            <Text style={styles.inputLabel}>담금주 용량 (L)</Text>
            <View style={styles.inputWithUnit}>
              <TextInput
                style={styles.textInput}
                keyboardType="decimal-pad"
                value={liquorL}
                onChangeText={setLiquorL}
              />
              <Text style={styles.unitText}>L</Text>
            </View>

            <Text style={styles.inputLabel}>담금주 도수 (%)</Text>
            <View style={styles.inputWithUnit}>
              <TextInput
                style={styles.textInput}
                keyboardType="decimal-pad"
                value={baseAbv}
                onChangeText={setBaseAbv}
              />
              <Text style={styles.unitText}>도(%)</Text>
            </View>

            <Text style={styles.inputLabel}>설탕 무게 (kg) - 무가당은 0</Text>
            <View style={styles.inputWithUnit}>
              <TextInput
                style={styles.textInput}
                keyboardType="decimal-pad"
                value={sugarKg}
                onChangeText={setSugarKg}
              />
              <Text style={styles.unitText}>kg</Text>
            </View>

            <Text style={styles.inputLabel}>담근 날짜</Text>
            <View style={styles.dateRow}>
              <TouchableOpacity
                style={[styles.dateInput, styles.dateDisplayBtn]}
                onPress={() => openCalendarForTarget({ mode: 'brew' }, brewDate)}
              >
                <Text style={styles.dateDisplayText}>{brewDate}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calendarBtn}
                onPress={() => openCalendarForTarget({ mode: 'brew' }, brewDate)}
              >
                <Text style={styles.calendarBtnText}>📅 달력</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.todayBtn} onPress={() => setBrewDate(getTodayString())}>
                <Text style={styles.todayBtnText}>오늘</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.harvestBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.harvestLabel}>
                  추천 건지는 날 ({fruitLabelName} · {calcResult.harvestDays}일 뒤)
                </Text>
                <Text style={styles.harvestSubNote}>🔔 일지 기록 시 당일 오전 9시 상단바 알림</Text>
              </View>
              <Text style={styles.harvestDateText}>{calcResult.harvestDate}</Text>
            </View>

            <TouchableOpacity style={styles.saveButton} onPress={handleSaveJournal}>
              <Text style={styles.saveButtonText}>담금주 기록하기</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          ref={tradScrollRef}
          style={styles.container}
          contentContainerStyle={styles.contentContainer}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.tradStatusCard}>
            <View style={styles.tradStatusRow}>
              <View style={styles.statusChip}>{renderFermentationStatus(isAged)}</View>
              <Text style={styles.tradBadge}>{tradBrewType}</Text>
            </View>
            <View style={styles.dPlusGrid}>
              <View style={styles.dPlusBox}>
                <Text style={styles.dPlusLabel}>양조기간 (밑술 기준)</Text>
                <Text style={styles.dPlusValue}>{getDPlusLabel(baseDate, currentDateNow)}</Text>
              </View>
              <View style={styles.resultDivider} />
              <View style={styles.dPlusBox}>
                <Text style={styles.dPlusLabel}>숙성기간 (채주 기준)</Text>
                <Text style={styles.dPlusValue}>
                  {harvestDate ? getDPlusLabel(harvestDate, currentDateNow) : '비어 있음'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.tipToggleBtn}
              onPress={() => setTradVesselTipExpanded((v) => !v)}
              activeOpacity={0.8}
            >
              <Text style={styles.tipToggleText}>
                🫙 용기 {vesselInfo.selectedCapacityL}L · 투입 {vesselInfo.fillRatioPct}% / 여유{' '}
                {vesselInfo.headroomPct}% {tradVesselTipExpanded ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>

            {tradVesselTipExpanded && (
              <View style={styles.tipContentBox}>
                <View style={styles.vesselHeaderRow}>
                  <Text style={styles.vesselTitle}>용기 선택 (80% 자동 기준)</Text>
                  <Text style={styles.vesselPctBadge}>자동 {vesselInfo.autoCapacityL}L</Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.vesselChipScroll}
                >
                  {VESSEL_SIZES_L.map((size) => {
                    const selected = vesselCapacityL === size;
                    return (
                      <TouchableOpacity
                        key={size}
                        style={[styles.vesselChipBtn, selected && styles.vesselChipBtnActive]}
                        onPress={() => {
                          setVesselCapacityL(size);
                          setVesselManualOverride(true);
                        }}
                      >
                        <Text
                          style={[
                            styles.vesselChipText,
                            selected && styles.vesselChipTextActive,
                          ]}
                        >
                          {size}L
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.gaugeTrack}>
                  <View
                    style={[
                      styles.gaugeFill,
                      { width: `${vesselInfo.barWidthPct}%` },
                      vesselInfo.isOver100
                        ? styles.gaugeDanger
                        : vesselInfo.isNearLimit
                        ? styles.gaugeWarn
                        : styles.gaugeSafe,
                    ]}
                  />
                </View>

                <Text style={styles.vesselSummaryText}>
                  누적 투입 약 {vesselInfo.cumulativeVolumeL}L / 용기 {vesselInfo.selectedCapacityL}L
                  (여유 {vesselInfo.headroomL}L)
                </Text>
                <Text
                  style={[
                    styles.vesselWarningText,
                    vesselInfo.isOver100
                      ? styles.warnDangerText
                      : vesselInfo.isNearLimit
                      ? styles.warnAmberText
                      : styles.warnSafeText,
                  ]}
                >
                  {vesselInfo.warningText}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>종류 (덧술 개수 자동 반영)</Text>
            <View style={styles.segmentRow}>
              {(['단양주', '이양주', '삼양주'] as BrewStageType[]).map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.segmentBtn, tradBrewType === type && styles.segmentBtnActive]}
                  onPress={() => setTradBrewType(type)}
                >
                  <Text
                    style={[
                      styles.segmentBtnText,
                      tradBrewType === type && styles.segmentBtnTextActive,
                    ]}
                  >
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.stageBox}>
              <Text style={styles.stageTitle}>밑술</Text>
              <View style={styles.segmentRow}>
                {(['맵쌀', '찹쌀'] as RiceType[]).map((rt) => (
                  <TouchableOpacity
                    key={rt}
                    style={[styles.segmentBtn, baseRiceType === rt && styles.segmentBtnActive]}
                    onPress={() => setBaseRiceType(rt)}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        baseRiceType === rt && styles.segmentBtnTextActive,
                      ]}
                    >
                      {rt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.subLabel}>쌀양 (kg)</Text>
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="decimal-pad"
                  value={baseRiceKg}
                  onChangeText={setBaseRiceKg}
                  placeholder="예: 0.7"
                />
                <Text style={styles.unitText}>kg</Text>
              </View>

              <Text style={styles.subLabel}>물양 (L)</Text>
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="decimal-pad"
                  value={baseWaterL}
                  onChangeText={setBaseWaterL}
                  placeholder="예: 3.5"
                />
                <Text style={styles.unitText}>L</Text>
              </View>

              <Text style={styles.subLabel}>누룩 종류</Text>
              <TextInput
                style={styles.plainInput}
                value={tradNuruk}
                onChangeText={setTradNuruk}
                placeholder="예: 진주곡자(앉은뱅이밀), 향온국"
              />

              <Text style={styles.subLabel}>누룩양 (g)</Text>
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="decimal-pad"
                  value={tradNurukG}
                  onChangeText={setTradNurukG}
                />
                <Text style={styles.unitText}>g</Text>
              </View>

              <View style={styles.processMethodRow}>
                {BASE_PROCESS_METHODS.map((method) => {
                  const active = normalizeBaseProcessMethod(baseProcessMethod) === method;
                  return (
                    <TouchableOpacity
                      key={method}
                      style={[styles.processChipBtn, active && styles.checkBoxBtnActive]}
                      onPress={() => setBaseProcessMethod(method)}
                    >
                      <Text
                        style={[styles.processChipText, active && styles.checkBoxTextActive]}
                        numberOfLines={1}
                      >
                        {active ? `☑${method}` : `☐${method}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.subLabel}>밑술 날짜</Text>
              <View style={styles.dateRow}>
                <TouchableOpacity
                  style={[styles.dateInput, styles.dateDisplayBtn]}
                  onPress={() => openCalendarForTarget({ mode: 'trad_base' }, baseDate)}
                >
                  <Text style={styles.dateDisplayText}>{baseDate}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.calendarBtn}
                  onPress={() => openCalendarForTarget({ mode: 'trad_base' }, baseDate)}
                >
                  <Text style={styles.calendarBtnText}>📅 달력</Text>
                </TouchableOpacity>
              </View>
            </View>

            {activeDeotsuls.map((d, idx) => (
              <View key={`deotsul-${idx}`} style={styles.stageBox}>
                <Text style={styles.stageTitle}>덧술 {idx + 1}</Text>
                <View style={styles.segmentRow}>
                  {(['맵쌀', '찹쌀'] as RiceType[]).map((rt) => (
                    <TouchableOpacity
                      key={rt}
                      style={[styles.segmentBtn, d.riceType === rt && styles.segmentBtnActive]}
                      onPress={() => {
                        if (idx === 0) setDeotsul1((p) => ({ ...p, riceType: rt }));
                        else setDeotsul2((p) => ({ ...p, riceType: rt }));
                      }}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          d.riceType === rt && styles.segmentBtnTextActive,
                        ]}
                      >
                        {rt}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.subLabel}>쌀양 (kg)</Text>
                <View style={styles.inputWithUnit}>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="decimal-pad"
                    value={d.riceKg}
                    onChangeText={(val) => {
                      if (idx === 0) setDeotsul1((p) => ({ ...p, riceKg: val }));
                      else setDeotsul2((p) => ({ ...p, riceKg: val }));
                    }}
                    placeholder="예: 3.5"
                  />
                  <Text style={styles.unitText}>kg</Text>
                </View>

                <Text style={styles.subLabel}>물양 (L)</Text>
                <View style={styles.inputWithUnit}>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="decimal-pad"
                    value={d.waterL}
                    onChangeText={(val) => {
                      if (idx === 0) setDeotsul1((p) => ({ ...p, waterL: val }));
                      else setDeotsul2((p) => ({ ...p, waterL: val }));
                    }}
                    placeholder="예: 0"
                  />
                  <Text style={styles.unitText}>L</Text>
                </View>

                {idx === 0 && tradBrewType === '삼양주' && (
                  <View style={styles.processMethodRow}>
                    {SAMYANG_DEOTSUL1_METHODS.map((method) => {
                      const active = (d.processMethod || '고두밥') === method;
                      return (
                        <TouchableOpacity
                          key={method}
                          style={[styles.processChipBtn, active && styles.checkBoxBtnActive]}
                          onPress={() => setDeotsul1((p) => ({ ...p, processMethod: method }))}
                        >
                          <Text
                            style={[styles.processChipText, active && styles.checkBoxTextActive]}
                            numberOfLines={1}
                          >
                            {active ? `☑${method}` : `☐${method}`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <Text style={styles.subLabel}>덧술 {idx + 1} 날짜</Text>
                <View style={styles.dateRow}>
                  <TouchableOpacity
                    style={[styles.dateInput, styles.dateDisplayBtn]}
                    onPress={() =>
                      openCalendarForTarget({ mode: 'trad_deotsul', index: idx }, d.date)
                    }
                  >
                    <Text style={styles.dateDisplayText}>{d.date}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.calendarBtn}
                    onPress={() =>
                      openCalendarForTarget({ mode: 'trad_deotsul', index: idx }, d.date)
                    }
                  >
                    <Text style={styles.calendarBtnText}>📅 달력</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <Text style={styles.inputLabel}>채주 날짜 (숙성기간 기준)</Text>
            <View style={styles.dateRow}>
              <TouchableOpacity
                style={[styles.dateInput, styles.dateDisplayBtn]}
                onPress={() => openCalendarForTarget({ mode: 'trad_harvest' }, harvestDate)}
              >
                <Text style={styles.dateDisplayText}>
                  {harvestDate ? harvestDate : '비어 있음 (달력 선택)'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calendarBtn}
                onPress={() => openCalendarForTarget({ mode: 'trad_harvest' }, harvestDate)}
              >
                <Text style={styles.calendarBtnText}>📅 달력</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.checkRow}>
              <TouchableOpacity
                style={[styles.checkBoxBtn, filterBase && styles.checkBoxBtnActive]}
                onPress={() => setFilterBase((v) => !v)}
              >
                <Text style={[styles.checkBoxText, filterBase && styles.checkBoxTextActive]}>
                  {filterBase ? '☑ 밑술 거름' : '☐ 밑술 거름'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.checkBoxBtn, beopje && styles.checkBoxBtnActive]}
                onPress={() => setBeopje((v) => !v)}
              >
                <Text style={[styles.checkBoxText, beopje && styles.checkBoxTextActive]}>
                  {beopje ? '☑ 법제' : '☐ 법제'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.ratioTableCard}>
              <Text style={styles.ratioTableTitle}>
                주방문 곡대비 비율표 (곡 {ratioTableData.totalGrainG.toLocaleString()}g)
              </Text>
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableCell, styles.tableHeader, { flex: 1.3 }]}>단계</Text>
                <Text style={[styles.tableCell, styles.tableHeader]}>곡</Text>
                <Text style={[styles.tableCell, styles.tableHeader]}>물(L)</Text>
                <Text style={[styles.tableCell, styles.tableHeader]}>누룩</Text>
                <Text style={[styles.tableCell, styles.tableHeader, { flex: 1.2 }]}>가공</Text>
              </View>

              {ratioTableData.rows.map((row, i) => (
                <View key={`row-${i}`} style={styles.tableBodyRow}>
                  <Text style={[styles.tableCell, { flex: 1.3 }]}>{row.step}</Text>
                  <Text style={styles.tableCell}>{row.grainG.toLocaleString()}g</Text>
                  <Text style={styles.tableCell}>
                    {row.waterL !== null ? formatLiters(row.waterL) : '-'}
                  </Text>
                  <Text style={styles.tableCell}>
                    {row.nurukG !== null ? `${row.nurukG.toLocaleString()}g` : '-'}
                  </Text>
                  <Text style={[styles.tableCell, { flex: 1.2 }]}>{row.method}</Text>
                </View>
              ))}

              <View style={styles.tableRatioRow}>
                <Text style={[styles.tableCell, styles.ratioBold, { flex: 1.3 }]}>곡대비 비율</Text>
                <Text style={[styles.tableCell, styles.ratioBold]}>1</Text>
                <Text style={[styles.tableCell, styles.ratioBold]}>
                  {ratioTableData.waterRatio}
                </Text>
                <Text style={[styles.tableCell, styles.ratioBold]}>
                  {ratioTableData.nurukRatio}
                </Text>
                <Text style={[styles.tableCell, styles.ratioBold, { flex: 1.2 }]}>자동계산</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.saveButton} onPress={handleSaveTraditionalJournal}>
              <Text style={styles.saveButtonText}>전통주 기록하기</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      <View style={styles.bottomNavBar}>
        <TouchableOpacity
          style={[styles.bottomNavItem, activeTab === 'calculator' && styles.bottomNavItemActive]}
          onPress={() => {
            Keyboard.dismiss();
            setActiveTab('calculator');
          }}
        >
          <Image
            source={FRUIT_IMAGES.돌배}
            style={styles.bottomNavImage}
            resizeMode="contain"
          />
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'calculator' && styles.bottomNavTextActive,
            ]}
          >
            담금주
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.bottomNavItem, activeTab === 'traditional' && styles.bottomNavItemActive]}
          onPress={() => {
            Keyboard.dismiss();
            setActiveTab('traditional');
          }}
        >
          <Text style={styles.bottomNavIcon}>🍶</Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'traditional' && styles.bottomNavTextActive,
            ]}
          >
            전통주
          </Text>
        </TouchableOpacity>
      </View>

      {/* 사진 확대 모달 (< > 바깥 배치 + 좌우 슬라이딩) */}
      <Modal
        visible={!!currentPreviewPhoto}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoPreview(null)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.photoPreviewCard}>
            {currentPreviewPhoto && photoPreview && (
              <>
                <View style={styles.recipeDetailHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.recipeDetailTitle}>📅 {currentPreviewPhoto.date}</Text>
                    <Text style={styles.photoCounterText}>
                      {photoPreview.index + 1} / {photoPreview.photos.length}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setPhotoPreview(null)}>
                    <Text style={styles.recipeCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.photoCarouselRow}>
                  {photoPreview.photos.length > 1 ? (
                    <TouchableOpacity
                      style={styles.photoSideBtn}
                      onPress={() => goToPhotoIndex(photoPreview.index - 1)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.photoSideBtnText}>{'<'}</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.photoSideSpacer} />
                  )}

                  <ScrollView
                    ref={photoPagerRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    style={{ width: PHOTO_STAGE_WIDTH, height: 320 }}
                    contentOffset={{ x: photoPreview.index * PHOTO_STAGE_WIDTH, y: 0 }}
                    onMomentumScrollEnd={(e) => {
                      const idx = Math.round(
                        e.nativeEvent.contentOffset.x / Math.max(1, PHOTO_STAGE_WIDTH)
                      );
                      setPhotoPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: Math.max(0, Math.min(idx, prev.photos.length - 1)),
                            }
                          : null
                      );
                    }}
                  >
                    {photoPreview.photos.map((photo) => (
                      <View
                        key={photo.id}
                        style={{
                          width: PHOTO_STAGE_WIDTH,
                          height: 320,
                          justifyContent: 'center',
                        }}
                      >
                        <Image
                          source={{ uri: photo.uri }}
                          style={styles.photoPreviewImage}
                          resizeMode="contain"
                        />
                      </View>
                    ))}
                  </ScrollView>

                  {photoPreview.photos.length > 1 ? (
                    <TouchableOpacity
                      style={styles.photoSideBtn}
                      onPress={() => goToPhotoIndex(photoPreview.index + 1)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.photoSideBtnText}>{'>'}</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.photoSideSpacer} />
                  )}
                </View>

                {photoPreview.photos.length > 1 && (
                  <View style={styles.photoDotsRow}>
                    {photoPreview.photos.map((p, idx) => (
                      <TouchableOpacity
                        key={p.id}
                        style={[
                          styles.photoDot,
                          idx === photoPreview.index && styles.photoDotActive,
                        ]}
                        onPress={() => goToPhotoIndex(idx)}
                      />
                    ))}
                  </View>
                )}

                {currentPreviewPhoto.note ? (
                  <Text style={styles.photoPreviewNote}>{currentPreviewPhoto.note}</Text>
                ) : null}
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={recipePickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRecipePickerVisible(false)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.recipePickerCard}>
            <View style={styles.recipeDetailHeader}>
              <Text style={styles.recipeDetailTitle}>담금주 레시피 선택 (13종)</Text>
              <TouchableOpacity onPress={() => setRecipePickerVisible(false)}>
                <Text style={styles.recipeCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ marginTop: 10 }}>
              <View style={styles.recipeGrid}>
                {FRUITS.map((fruit) => (
                  <TouchableOpacity
                    key={fruit.name}
                    style={styles.recipeGridCard}
                    onPress={() => {
                      setRecipePickerVisible(false);
                      setSelectedRecipeFruit(fruit);
                    }}
                  >
                    <View style={styles.recipeIllustrationBox}>
                      <Image
                        source={FRUIT_IMAGES[fruit.name]}
                        style={styles.recipeCardImage}
                        resizeMode="cover"
                      />
                    </View>
                    <Text style={styles.recipeCardTitle}>{fruit.liquorName}</Text>
                    <Text style={styles.recipeCardSeason} numberOfLines={1}>
                      {fruit.season}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!selectedRecipeFruit}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedRecipeFruit(null)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.recipeDetailCard}>
            {selectedRecipeFruit && (
              <>
                <View style={styles.recipeDetailHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recipeDetailTitle}>
                      {selectedRecipeFruit.liquorName} ({selectedRecipeFruit.name})
                    </Text>
                    <Text style={styles.recipeDetailSeason}>
                      제철: {selectedRecipeFruit.season}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedRecipeFruit(null)}>
                    <Text style={styles.recipeCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ marginVertical: 10 }}>
                  <Image
                    source={FRUIT_IMAGES[selectedRecipeFruit.name]}
                    style={styles.recipeDetailHeroImage}
                    resizeMode="cover"
                  />
                  <Text style={styles.recipeSummaryText}>{selectedRecipeFruit.summary}</Text>
                  {selectedRecipeFruit.steps.map((step, i) => (
                    <View key={i} style={styles.stepItemCard}>
                      <Text style={styles.stepTitle}>
                        {i + 1}. {step.title}
                      </Text>
                      <Text style={styles.stepDesc}>{step.description}</Text>
                    </View>
                  ))}
                  <View style={styles.cautionBox}>
                    <Text style={styles.cautionTitle}>주의점</Text>
                    <Text style={styles.cautionText}>{selectedRecipeFruit.caution}</Text>
                  </View>
                </ScrollView>

                <TouchableOpacity
                  style={styles.recipeDoneBtn}
                  onPress={() => setSelectedRecipeFruit(null)}
                >
                  <Text style={styles.recipeDoneText}>닫기</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={tradRecipeModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTradRecipeModalVisible(false)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.recipeDetailCard}>
            <View style={styles.recipeDetailHeader}>
              <Text style={styles.recipeDetailTitle}>전통주 레시피 가이드</Text>
              <TouchableOpacity onPress={() => setTradRecipeModalVisible(false)}>
                <Text style={styles.recipeCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ marginVertical: 12 }}>
              <Text style={styles.guideSectionTitle}>1. 양조 차수</Text>
              <Text style={styles.recipeSummaryText}>
                • 단양주: 밑술만 빚어 발효 (덧술 없음, 빠른 발효·산뜻함){'\n'}• 이양주: 밑술 +
                덧술 1회 (석탄주 등 가장 많이 쓰는 기본 구성){'\n'}• 삼양주: 밑술 + 덧술 2회
                (농도와 향이 깊고 안정적)
              </Text>

              <Text style={styles.guideSectionTitle}>2. 가공 방식별 특징</Text>
              <Text style={styles.recipeSummaryText}>
                • 죽 / 범벅: 밑술 당화와 효소 활성에 유리 (수분·부피 변화 큼){'\n'}• 백설기 /
                구멍떡: 잡균 억제와 단맛·향 균형에 유리{'\n'}• 고두밥: 덧술에서 알갱이 형태를
                유지하며 발효 안정성 확보
              </Text>

              <Text style={styles.guideSectionTitle}>3. 곡 대비 비율표 보는 법</Text>
              <Text style={styles.recipeSummaryText}>
                • 물 비율: 보통 1.0~1.5 내외가 표준이며, 낮을수록 농축·높을수록 깔끔합니다.
                {'\n'}• 누룩 비율: 0.08~0.15(8~15%) 범위에서 향·산도·단맛 균형을 조절합니다.
              </Text>

              <Text style={styles.guideSectionTitle}>4. 용기·채주·기록 관리</Text>
              <Text style={styles.recipeSummaryText}>
                • 상단 카드의 용기(3·4·5·8·10·15·20L)는 발효 거품 여유를 고려해 80% 기준 자동
                선택됩니다.{'\n'}• 채주 날짜를 입력하면 상태가 양조중에서 숙성중으로 바뀌고
                D+일수가 계산됩니다.{'\n'}• 사진기록은 메뉴(☰)에서 기록을 눌러 여는 팝업에서
                추가·날짜 수정·확대 보기가 가능합니다.
              </Text>
            </ScrollView>
            <TouchableOpacity
              style={styles.recipeDoneBtn}
              onPress={() => setTradRecipeModalVisible(false)}
            >
              <Text style={styles.recipeDoneText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!calendarTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarTarget(null)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.calendarModalCard}>
            <Text style={styles.calendarSubCaption}>{calendarCaptionText}</Text>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                onPress={() => {
                  if (calMonth === 0) {
                    setCalYear((y) => y - 1);
                    setCalMonth(11);
                  } else setCalMonth((m) => m - 1);
                }}
                style={styles.calNavBtn}
              >
                <Text style={styles.calNavText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.calHeaderTitle}>
                {calYear}년 {calMonth + 1}월
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (calMonth === 11) {
                    setCalYear((y) => y + 1);
                    setCalMonth(0);
                  } else setCalMonth((m) => m + 1);
                }}
                style={styles.calNavBtn}
              >
                <Text style={styles.calNavText}>▶</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.daysGrid}>
              {calendarDays.map((day, index) => {
                if (day === null) return <View key={`e-${index}`} style={styles.dayCell} />;
                const cellDateStr = formatDate(new Date(calYear, calMonth, day));
                const isSelected = cellDateStr === calSelectedDateStr;
                return (
                  <TouchableOpacity
                    key={`d-${day}`}
                    style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                    onPress={() => handleApplyPickedDate(cellDateStr)}
                  >
                    <Text style={[styles.dayCellText, isSelected && styles.dayCellTextSelected]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.calendarFooter}>
              <TouchableOpacity
                style={styles.calTodaySelectBtn}
                onPress={() => handleApplyPickedDate(getTodayString())}
              >
                <Text style={styles.calTodaySelectText}>오늘 날짜 선택</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.calCloseBtn} onPress={() => setCalendarTarget(null)}>
                <Text style={styles.calCloseText}>닫기</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={memoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMemoModalVisible(false)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.memoModalCard}>
            <Text style={styles.memoModalTitle}>📝 특이사항 메모</Text>
            <Text style={styles.memoModalSub}>{editingLiquorLabel}</Text>
            <TextInput
              style={styles.memoInput}
              multiline
              value={memoDraft}
              onChangeText={setMemoDraft}
              placeholder="예: 하루 1회 병 뒤집기, 1주 뒤 10% 당침 즙 분리 예정 등"
            />
            <View style={styles.memoModalButtons}>
              <TouchableOpacity
                style={styles.memoCancelBtn}
                onPress={() => setMemoModalVisible(false)}
              >
                <Text style={styles.memoCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.memoSaveBtn} onPress={handleSaveMemo}>
                <Text style={styles.memoSaveText}>저장</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setRecipePopup(null);
          setEditingTradDraft(null);
          setPopupSeqDraft(null);
          setMenuOpen(false);
        }}
      >
        <View style={styles.drawerOverlay}>
          <View style={styles.drawerContainer}>
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>메뉴</Text>
              <TouchableOpacity
                onPress={() => {
                  setRecipePopup(null);
                  setEditingTradDraft(null);
                  setPopupSeqDraft(null);
                  setMenuOpen(false);
                }}
              >
                <Text style={styles.drawerClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.journalList} contentContainerStyle={{ paddingBottom: 36 }}>
              {/* 1. 전통주 */}
              <TouchableOpacity
                style={styles.drawerSectionHeader}
                onPress={() => setTradSectionExpanded((p) => !p)}
              >
                <Text style={styles.drawerSectionTitle}>
                  🍶 전통주 ({activeTradJournals.length})
                </Text>
                <Text style={styles.sectionPlusMinusIcon}>{tradSectionExpanded ? '−' : '+'}</Text>
              </TouchableOpacity>

              {tradSectionExpanded &&
                activeTradJournals.map((item, idx) => {
                  const isExpanded = !!expandedTradIds[item.id];
                  const ratio = buildTradRatioTable(item);
                  const numValue = getTradNumberValue(item, idx);
                  const hasHarvestDate = Boolean(item.harvestDate && item.harvestDate.trim());
                  const itemVessel = computeVesselInfo(item, item.vesselCapacityL);
                  const photoCount = item.photos?.length || 0;
                  const deotsulCount =
                    item.brewType === '삼양주' ? 2 : item.brewType === '이양주' ? 1 : 0;

                  return (
                    <View key={item.id} style={styles.journalCard}>
                      <View style={styles.journalSummaryRow}>
                        <TouchableOpacity
                          style={styles.tradHeaderLeft}
                          activeOpacity={0.75}
                          onPress={() =>
                            setExpandedTradIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                        >
                          <TextInput
                            style={styles.tradSeqInput}
                            value={seqDrafts[item.id] ?? `#${numValue}`}
                            onFocus={() =>
                              setSeqDrafts((prev) => ({ ...prev, [item.id]: String(numValue) }))
                            }
                            onChangeText={(text) => {
                              const digits = text.replace(/[^0-9]/g, '');
                              setSeqDrafts((prev) => ({ ...prev, [item.id]: digits }));
                            }}
                            onBlur={() => commitTradSeqDraft(item.id, numValue)}
                            onSubmitEditing={() => commitTradSeqDraft(item.id, numValue)}
                            keyboardType="number-pad"
                            returnKeyType="done"
                            selectTextOnFocus
                          />
                          <Text style={styles.journalSummaryText} numberOfLines={1}>
                            {item.brewType} -
                          </Text>
                          <TextInput
                            style={styles.tradNameSlotInput}
                            value={item.liquorName ?? ''}
                            onChangeText={(text) => handleUpdateTradLiquorName(item.id, text)}
                            placeholder="술이름"
                            placeholderTextColor="#9CA3AF"
                            returnKeyType="done"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            setExpandedTradIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={styles.plusMinusIcon}>{isExpanded ? '−' : '+'}</Text>
                        </TouchableOpacity>
                      </View>

                      {isExpanded && (
                        <TouchableOpacity
                          activeOpacity={0.92}
                          style={styles.journalDetailBox}
                          onPress={() => {
                            if (recipePopup?.kind === 'trad' && recipePopup.item.id === item.id) {
                              setPopupSeqDraft(null);
                              setEditingTradDraft(null);
                              setRecipePopup(null);
                            } else {
                              openTradPopup(item);
                            }
                          }}
                        >
                          <View style={styles.stageBadgeRow}>
                            {renderFermentationStatus(hasHarvestDate, true)}
                            <Text style={styles.vesselMiniTag}>
                              {itemVessel.selectedCapacityL}L · 사진 {photoCount}장
                            </Text>
                          </View>

                          <Text style={styles.journalDetailLine}>
                            • 누룩: {item.nuruk} ({ratio.totalNurukG}g)
                          </Text>
                          <Text style={styles.journalDetailLine}>
                            • 밑술: {normalizeBaseProcessMethod(item.baseProcessMethod)} ·{' '}
                            {item.baseRiceType} {item.baseRiceKg}kg / 물 {item.baseWaterL}L (
                            {item.baseDate})
                          </Text>

                          {Array.from({ length: deotsulCount }).map((_, dIdx) => {
                            const dDate = item.deotsuls?.[dIdx]?.date || '비어 있음';
                            return (
                              <View key={`menu-d-${dIdx}`} style={styles.harvestLineRow}>
                                <Text style={styles.journalDetailLine}>
                                  • 덧술{dIdx + 1} {dDate}
                                </Text>
                                <TouchableOpacity
                                  style={styles.inlineCalendarBtn}
                                  onPress={() =>
                                    openCalendarForTarget(
                                      {
                                        mode: 'trad_deotsul_journal',
                                        journalId: item.id,
                                        index: dIdx,
                                        title: formatTradHeading(item, idx),
                                      },
                                      item.deotsuls?.[dIdx]?.date
                                    )
                                  }
                                >
                                  <Text style={styles.inlineCalendarIcon}>📅</Text>
                                </TouchableOpacity>
                              </View>
                            );
                          })}

                          <View style={styles.harvestLineRow}>
                            <Text style={styles.journalDetailLine}>
                              • 채주: {item.harvestDate || '비어 있음'}
                            </Text>
                            <TouchableOpacity
                              style={styles.inlineCalendarBtn}
                              onPress={() =>
                                openCalendarForTarget(
                                  {
                                    mode: 'trad_harvest_journal',
                                    journalId: item.id,
                                    title: formatTradHeading(item, idx),
                                  },
                                  item.harvestDate
                                )
                              }
                            >
                              <Text style={styles.inlineCalendarIcon}>📅</Text>
                            </TouchableOpacity>
                          </View>

                          {item.harvestDate ? (
                            <Text style={styles.elapsedDaysLine}>
                              • 숙성 {getDPlusLabel(item.harvestDate, currentDateNow)}
                            </Text>
                          ) : null}

                          {item.memo ? (
                            <View style={styles.memoSavedBox}>
                              <Text style={styles.memoSavedLabel}>특이사항 메모</Text>
                              <Text style={styles.memoSavedText}>{item.memo}</Text>
                            </View>
                          ) : null}
                          <View style={styles.journalActionRow}>
                            <TouchableOpacity
                              style={styles.memoIconBtn}
                              onPress={() => {
                                setEditingKind('trad');
                                setEditingJournalId(item.id);
                                setEditingLiquorLabel(formatTradHeading(item, idx));
                                setMemoDraft(item.memo || '');
                                setMemoModalVisible(true);
                              }}
                            >
                              <Text style={styles.memoIconBtnText}>
                                📝 {item.memo ? '메모 수정' : '메모'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.deleteBtn}
                              onPress={() => handleDeleteTradJournal(item)}
                            >
                              <Text style={styles.deleteBtnText}>기록 삭제</Text>
                            </TouchableOpacity>
                          </View>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}

              {/* 2. 담금주 */}
              <TouchableOpacity
                style={styles.drawerSectionHeader}
                onPress={() => setDamgeumSectionExpanded((p) => !p)}
              >
                <Text style={styles.drawerSectionTitle}>
                  📔 담금주 ({activeDamgeumJournals.length})
                </Text>
                <Text style={styles.sectionPlusMinusIcon}>
                  {damgeumSectionExpanded ? '−' : '+'}
                </Text>
              </TouchableOpacity>

              {damgeumSectionExpanded &&
                activeDamgeumJournals.map((item) => {
                  const isExpanded = !!expandedJournalIds[item.id];
                  const sugarVal = item.sugarKg ?? '0';
                  const isItemAlarmOn = item.alarmEnabled ?? Boolean(item.notificationId);
                  return (
                    <View key={item.id} style={styles.journalCard}>
                      <TouchableOpacity
                        style={styles.journalSummaryRow}
                        onPress={() =>
                          setExpandedJournalIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                      >
                        <Text style={styles.journalSummaryText}>
                          {item.liquorName} - {item.brewDate}
                        </Text>
                        <Text style={styles.plusMinusIcon}>{isExpanded ? '−' : '+'}</Text>
                      </TouchableOpacity>

                      {isExpanded && (
                        <TouchableOpacity
                          activeOpacity={0.92}
                          style={styles.journalDetailBox}
                          onPress={() => {
                            setPopupSeqDraft(null);
                            setEditingTradDraft(null);
                            setRecipePopup((prev) =>
                              prev?.kind === 'damgeum' && prev.item.id === item.id
                                ? null
                                : { kind: 'damgeum', item }
                            );
                          }}
                        >
                          <Text style={styles.journalDetailLine}>• 담근 날짜: {item.brewDate}</Text>
                          <Text style={styles.journalDetailLine}>• 담금 도수: {item.baseAbv}%</Text>
                          <Text style={styles.journalDetailLine}>
                            • 예상 도수: {item.expectedAbv}%
                          </Text>

                          <View style={styles.harvestLineRow}>
                            <Text style={styles.journalDetailLine}>
                              • 과일 건지는 날: {item.harvestDate}
                            </Text>
                            <TouchableOpacity
                              style={styles.inlineCalendarBtn}
                              onPress={() =>
                                openCalendarForTarget(
                                  {
                                    mode: 'harvest',
                                    journalId: item.id,
                                    liquorName: item.liquorName,
                                  },
                                  item.harvestDate
                                )
                              }
                            >
                              <Text style={styles.inlineCalendarIcon}>📅</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.bellToggleBtn}
                              onPress={() => handleToggleItemAlarm(item)}
                            >
                              <Text
                                style={[
                                  styles.bellIcon,
                                  isItemAlarmOn ? styles.bellActive : styles.bellInactive,
                                ]}
                              >
                                🔔
                              </Text>
                            </TouchableOpacity>
                          </View>

                          <Text style={styles.elapsedDaysLine}>
                            • {getElapsedDaysLabel(item.brewDate, currentDateNow)}
                          </Text>
                          <Text style={styles.journalDetailSub}>
                            (과일 {item.fruitKg}kg / 술 {item.liquorL}L / 설탕 {sugarVal}kg / 예상량{' '}
                            {item.expectedVolume}L)
                          </Text>

                          {item.memo ? (
                            <View style={styles.memoSavedBox}>
                              <Text style={styles.memoSavedLabel}>특이사항 메모</Text>
                              <Text style={styles.memoSavedText}>{item.memo}</Text>
                            </View>
                          ) : null}

                          <View style={styles.journalActionRow}>
                            <TouchableOpacity
                              style={styles.memoIconBtn}
                              onPress={() => {
                                setEditingKind('damgeum');
                                setEditingJournalId(item.id);
                                setEditingLiquorLabel(`${item.liquorName} (${item.brewDate})`);
                                setMemoDraft(item.memo || '');
                                setMemoModalVisible(true);
                              }}
                            >
                              <Text style={styles.memoIconBtnText}>
                                📝 {item.memo ? '메모 수정' : '메모'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.deleteBtn}
                              onPress={() => handleDeleteJournal(item)}
                            >
                              <Text style={styles.deleteBtnText}>기록 삭제</Text>
                            </TouchableOpacity>
                          </View>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}

              {/* 3. 완료 (전통주 / 담금주 분류) */}
              <TouchableOpacity
                style={styles.drawerSectionHeader}
                onPress={() => setCompletedSectionExpanded((p) => !p)}
              >
                <Text style={styles.drawerSectionTitle}>✅ 완료 ({completedTotalCount})</Text>
                <Text style={styles.sectionPlusMinusIcon}>
                  {completedSectionExpanded ? '−' : '+'}
                </Text>
              </TouchableOpacity>

              {completedSectionExpanded && (
                <View style={styles.completedGroupBox}>
                  <TouchableOpacity
                    style={styles.completedSubHeader}
                    onPress={() => setCompletedTradExpanded((p) => !p)}
                  >
                    <Text style={styles.completedSubTitle}>
                      🍶 전통주 ({completedTradJournals.length})
                    </Text>
                    <Text style={styles.completedSubIcon}>
                      {completedTradExpanded ? '−' : '+'}
                    </Text>
                  </TouchableOpacity>

                  {completedTradExpanded &&
                    completedTradJournals.map((item, idx) => {
                      const isExpanded = !!expandedCompletedTradIds[item.id];
                      const ratio = buildTradRatioTable(item);
                      const numTag = getTradNumberTag(item, idx);
                      return (
                        <View key={`done-trad-${item.id}`} style={styles.journalCard}>
                          <TouchableOpacity
                            style={styles.journalSummaryRow}
                            onPress={() =>
                              setExpandedCompletedTradIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                          >
                            <Text style={styles.journalSummaryText} numberOfLines={1}>
                              {formatTradHeading({ ...item, title: numTag }, idx)}
                            </Text>
                            <Text style={styles.plusMinusIcon}>{isExpanded ? '−' : '+'}</Text>
                          </TouchableOpacity>

                          {isExpanded && (
                            <View style={styles.journalDetailBox}>
                              <Text style={styles.journalDetailLine}>
                                • 누룩: {item.nuruk} ({ratio.totalNurukG}g)
                              </Text>
                              <Text style={styles.journalDetailLine}>
                                • 밑술: {item.baseRiceType} {item.baseRiceKg}kg / 물{' '}
                                {item.baseWaterL}L ({item.baseDate})
                              </Text>
                              <Text style={styles.journalDetailLine}>
                                • 채주: {item.harvestDate || '비어 있음'}
                              </Text>
                              <View style={styles.journalActionRow}>
                                <TouchableOpacity
                                  style={styles.restoreBtn}
                                  onPress={() => handleRestoreTradFromCompleted(item)}
                                >
                                  <Text style={styles.restoreBtnText}>취소 (복구)</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={styles.deleteBtn}
                                  onPress={() => handleDeleteTradJournal(item)}
                                >
                                  <Text style={styles.deleteBtnText}>기록 삭제</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}

                  <TouchableOpacity
                    style={[styles.completedSubHeader, { marginTop: 8 }]}
                    onPress={() => setCompletedDamgeumExpanded((p) => !p)}
                  >
                    <Text style={styles.completedSubTitle}>
                      📔 담금주 ({completedDamgeumJournals.length})
                    </Text>
                    <Text style={styles.completedSubIcon}>
                      {completedDamgeumExpanded ? '−' : '+'}
                    </Text>
                  </TouchableOpacity>

                  {completedDamgeumExpanded &&
                    completedDamgeumJournals.map((item) => {
                      const isExpanded = !!expandedCompletedDamgeumIds[item.id];
                      return (
                        <View key={`done-dam-${item.id}`} style={styles.journalCard}>
                          <TouchableOpacity
                            style={styles.journalSummaryRow}
                            onPress={() =>
                              setExpandedCompletedDamgeumIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                          >
                            <Text style={styles.journalSummaryText} numberOfLines={1}>
                              {item.liquorName} - {item.brewDate}
                            </Text>
                            <Text style={styles.plusMinusIcon}>{isExpanded ? '−' : '+'}</Text>
                          </TouchableOpacity>

                          {isExpanded && (
                            <View style={styles.journalDetailBox}>
                              <Text style={styles.journalDetailLine}>
                                • 담근 날짜: {item.brewDate}
                              </Text>
                              <Text style={styles.journalDetailLine}>
                                • 건지는 날: {item.harvestDate}
                              </Text>
                              <Text style={styles.journalDetailSub}>
                                (과일 {item.fruitKg}kg / 술 {item.liquorL}L / 예상{' '}
                                {item.expectedVolume}L)
                              </Text>
                              <View style={styles.journalActionRow}>
                                <TouchableOpacity
                                  style={styles.restoreBtn}
                                  onPress={() => handleRestoreDamgeumFromCompleted(item)}
                                >
                                  <Text style={styles.restoreBtnText}>취소 (복구)</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={styles.deleteBtn}
                                  onPress={() => handleDeleteJournal(item)}
                                >
                                  <Text style={styles.deleteBtnText}>기록 삭제</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}
                </View>
              )}
            </ScrollView>
          </View>
          <TouchableOpacity
            style={styles.drawerBackdrop}
            onPress={() => {
              setRecipePopup(null);
              setEditingTradDraft(null);
              setPopupSeqDraft(null);
              setMenuOpen(false);
            }}
          />
        </View>
      </Modal>

      <Modal
        visible={!!recipePopup}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setPopupSeqDraft(null);
          setEditingTradDraft(null);
          setRecipePopup(null);
        }}
      >
        <View style={styles.modalCenterOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={() => {
              setPopupSeqDraft(null);
              setEditingTradDraft(null);
              setRecipePopup(null);
            }}
          />
          <View style={styles.recipePopupCard}>
            <TouchableOpacity
              style={styles.recipePopupHeader}
              onPress={() => {
                setPopupSeqDraft(null);
                setEditingTradDraft(null);
                setRecipePopup(null);
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.recipePopupTitle}>
                {recipePopup?.kind === 'trad' && editingTradDraft
                  ? formatTradHeading(editingTradDraft)
                  : recipePopup?.kind === 'damgeum'
                  ? recipePopup.item.liquorName
                  : ''}
              </Text>
              <Text style={styles.recipePopupCloseHint}>다시 눌러 닫기 ✕</Text>
            </TouchableOpacity>

            <ScrollView
              style={styles.recipePopupScroll}
              contentContainerStyle={{ paddingBottom: 16 }}
              showsVerticalScrollIndicator
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {recipePopup?.kind === 'trad' && editingTradDraft && popupTradRatio ? (
                <View>
                  <View style={styles.popupStatusBar}>
                    {renderFermentationStatus(
                      Boolean(editingTradDraft.harvestDate && editingTradDraft.harvestDate.trim()),
                      true
                    )}
                  </View>

                  <View style={styles.popupGrid2}>
                    <View style={{ flex: 0.45 }}>
                      <Text style={styles.popupCompactLabel}>번호</Text>
                      <TextInput
                        style={styles.popupEditInput}
                        value={popupSeqDraft ?? `#${getTradNumberValue(editingTradDraft)}`}
                        onFocus={() =>
                          setPopupSeqDraft(String(getTradNumberValue(editingTradDraft)))
                        }
                        onChangeText={(val) => setPopupSeqDraft(val.replace(/[^0-9]/g, ''))}
                        onBlur={commitPopupSeqDraft}
                        onSubmitEditing={commitPopupSeqDraft}
                        keyboardType="number-pad"
                        selectTextOnFocus
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.popupCompactLabel}>술 이름</Text>
                      <TextInput
                        style={styles.popupEditInput}
                        value={editingTradDraft.liquorName ?? ''}
                        onChangeText={(val) =>
                          setEditingTradDraft((prev) => (prev ? { ...prev, liquorName: val } : prev))
                        }
                        placeholder="예: 석탄주"
                      />
                    </View>
                  </View>

                  <Text style={styles.popupCompactLabel}>종류 (덧술 개수 자동 반영)</Text>
                  <View style={styles.popupSegRow}>
                    {(['단양주', '이양주', '삼양주'] as BrewStageType[]).map((t) => (
                      <TouchableOpacity
                        key={t}
                        style={[
                          styles.popupSegBtn,
                          editingTradDraft.brewType === t && styles.segmentBtnActive,
                        ]}
                        onPress={() => handleChangePopupBrewType(t)}
                      >
                        <Text
                          style={[
                            styles.popupSegText,
                            editingTradDraft.brewType === t && styles.segmentBtnTextActive,
                          ]}
                        >
                          {t}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.popupStageBox}>
                    <Text style={styles.popupStageTitle}>밑술</Text>
                    <View style={styles.popupSegRow}>
                      {(['맵쌀', '찹쌀'] as RiceType[]).map((rt) => (
                        <TouchableOpacity
                          key={rt}
                          style={[
                            styles.popupSegBtn,
                            editingTradDraft.baseRiceType === rt && styles.segmentBtnActive,
                          ]}
                          onPress={() =>
                            setEditingTradDraft((prev) =>
                              prev ? { ...prev, baseRiceType: rt } : prev
                            )
                          }
                        >
                          <Text
                            style={[
                              styles.popupSegText,
                              editingTradDraft.baseRiceType === rt && styles.segmentBtnTextActive,
                            ]}
                          >
                            {rt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={styles.popupGrid2}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.popupMiniSub}>쌀양 (kg)</Text>
                        <TextInput
                          style={styles.popupEditInput}
                          keyboardType="decimal-pad"
                          value={editingTradDraft.baseRiceKg}
                          onChangeText={(val) =>
                            setEditingTradDraft((prev) =>
                              prev ? { ...prev, baseRiceKg: val } : prev
                            )
                          }
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.popupMiniSub}>물양 (L)</Text>
                        <TextInput
                          style={styles.popupEditInput}
                          keyboardType="decimal-pad"
                          value={editingTradDraft.baseWaterL}
                          onChangeText={(val) =>
                            setEditingTradDraft((prev) =>
                              prev ? { ...prev, baseWaterL: val } : prev
                            )
                          }
                        />
                      </View>
                    </View>

                    <View style={styles.popupGrid2}>
                      <View style={{ flex: 1.3 }}>
                        <Text style={styles.popupMiniSub}>누룩 종류</Text>
                        <TextInput
                          style={styles.popupEditInput}
                          value={editingTradDraft.nuruk}
                          onChangeText={(val) =>
                            setEditingTradDraft((prev) => (prev ? { ...prev, nuruk: val } : prev))
                          }
                        />
                      </View>
                      <View style={{ flex: 0.9 }}>
                        <Text style={styles.popupMiniSub}>누룩양 (g)</Text>
                        <TextInput
                          style={styles.popupEditInput}
                          keyboardType="decimal-pad"
                          value={editingTradDraft.nurukG}
                          onChangeText={(val) =>
                            setEditingTradDraft((prev) => (prev ? { ...prev, nurukG: val } : prev))
                          }
                        />
                      </View>
                    </View>

                    <View style={styles.popupProcessRow}>
                      {BASE_PROCESS_METHODS.map((method) => {
                        const active =
                          normalizeBaseProcessMethod(editingTradDraft.baseProcessMethod) === method;
                        return (
                          <TouchableOpacity
                            key={method}
                            style={[styles.popupProcessChip, active && styles.checkBoxBtnActive]}
                            onPress={() =>
                              setEditingTradDraft((prev) =>
                                prev ? { ...prev, baseProcessMethod: method } : prev
                              )
                            }
                          >
                            <Text
                              style={[
                                styles.popupProcessText,
                                active && styles.checkBoxTextActive,
                              ]}
                              numberOfLines={1}
                            >
                              {active ? `☑${method}` : `☐${method}`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={styles.popupMiniSub}>밑술 날짜</Text>
                    <TouchableOpacity
                      style={[styles.popupEditInput, { justifyContent: 'center' }]}
                      onPress={() =>
                        openCalendarForTarget(
                          {
                            mode: 'popup_trad_base',
                            title: formatTradHeading(editingTradDraft),
                          },
                          editingTradDraft.baseDate
                        )
                      }
                    >
                      <Text style={styles.popupReadValCompact}>
                        {editingTradDraft.baseDate || '달력 선택'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {(editingTradDraft.deotsuls || [])
                    .slice(
                      0,
                      editingTradDraft.brewType === '단양주'
                        ? 0
                        : editingTradDraft.brewType === '이양주'
                        ? 1
                        : 2
                    )
                    .map((d, i) => (
                      <View key={`p-d-${i}`} style={styles.popupStageBox}>
                        <Text style={styles.popupStageTitle}>덧술 {i + 1}</Text>
                        <View style={styles.popupSegRow}>
                          {(['맵쌀', '찹쌀'] as RiceType[]).map((rt) => (
                            <TouchableOpacity
                              key={rt}
                              style={[
                                styles.popupSegBtn,
                                d.riceType === rt && styles.segmentBtnActive,
                              ]}
                              onPress={() =>
                                setEditingTradDraft((prev) => {
                                  if (!prev) return prev;
                                  const next = [...prev.deotsuls];
                                  next[i] = { ...next[i], riceType: rt };
                                  return { ...prev, deotsuls: next };
                                })
                              }
                            >
                              <Text
                                style={[
                                  styles.popupSegText,
                                  d.riceType === rt && styles.segmentBtnTextActive,
                                ]}
                              >
                                {rt}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <View style={styles.popupGrid2}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.popupMiniSub}>쌀양 (kg)</Text>
                            <TextInput
                              style={styles.popupEditInput}
                              keyboardType="decimal-pad"
                              value={d.riceKg}
                              onChangeText={(val) =>
                                setEditingTradDraft((prev) => {
                                  if (!prev) return prev;
                                  const next = [...prev.deotsuls];
                                  next[i] = { ...next[i], riceKg: val };
                                  return { ...prev, deotsuls: next };
                                })
                              }
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.popupMiniSub}>물양 (L)</Text>
                            <TextInput
                              style={styles.popupEditInput}
                              keyboardType="decimal-pad"
                              value={d.waterL}
                              onChangeText={(val) =>
                                setEditingTradDraft((prev) => {
                                  if (!prev) return prev;
                                  const next = [...prev.deotsuls];
                                  next[i] = { ...next[i], waterL: val };
                                  return { ...prev, deotsuls: next };
                                })
                              }
                            />
                          </View>
                          <View style={{ flex: 1.25 }}>
                            <Text style={styles.popupMiniSub}>덧술 {i + 1} 날짜</Text>
                            <TouchableOpacity
                              style={[styles.popupEditInput, { justifyContent: 'center' }]}
                              onPress={() =>
                                openCalendarForTarget(
                                  {
                                    mode: 'popup_trad_deotsul',
                                    index: i,
                                    title: formatTradHeading(editingTradDraft),
                                  },
                                  d.date
                                )
                              }
                            >
                              <Text style={styles.popupReadValCompact} numberOfLines={1}>
                                📅 {d.date || '달력'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        {i === 0 && editingTradDraft.brewType === '삼양주' && (
                          <View style={styles.popupProcessRow}>
                            {SAMYANG_DEOTSUL1_METHODS.map((method) => {
                              const active = (d.processMethod || '고두밥') === method;
                              return (
                                <TouchableOpacity
                                  key={method}
                                  style={[styles.popupProcessChip, active && styles.checkBoxBtnActive]}
                                  onPress={() =>
                                    setEditingTradDraft((prev) => {
                                      if (!prev) return prev;
                                      const next = [...prev.deotsuls];
                                      next[i] = { ...next[i], processMethod: method };
                                      return { ...prev, deotsuls: next };
                                    })
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.popupProcessText,
                                      active && styles.checkBoxTextActive,
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {active ? `☑${method}` : `☐${method}`}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )}
                      </View>
                    ))}

                  <Text style={styles.popupCompactLabel}>채주 날짜</Text>
                  <View style={styles.dateRow}>
                    <TouchableOpacity
                      style={[styles.popupEditInput, { flex: 1, justifyContent: 'center' }]}
                      onPress={() =>
                        openCalendarForTarget(
                          {
                            mode: 'trad_harvest_journal',
                            journalId: editingTradDraft.id,
                            title: formatTradHeading(editingTradDraft),
                          },
                          editingTradDraft.harvestDate
                        )
                      }
                    >
                      <Text style={styles.popupReadValCompact}>
                        {editingTradDraft.harvestDate
                          ? `${editingTradDraft.harvestDate} (숙성 ${getDPlusLabel(
                              editingTradDraft.harvestDate,
                              currentDateNow
                            )})`
                          : '비어 있음 (달력 선택)'}
                      </Text>
                    </TouchableOpacity>
                    {editingTradDraft.harvestDate ? (
                      <TouchableOpacity
                        style={styles.popupClearBtn}
                        onPress={() =>
                          setEditingTradDraft((prev) =>
                            prev ? { ...prev, harvestDate: '' } : prev
                          )
                        }
                      >
                        <Text style={styles.popupClearBtnText}>비움</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <View style={styles.popupRatioBox}>
                    <Text style={styles.popupRatioTitle}>
                      주방문 곡대비 비율표 (곡 {popupTradRatio.totalGrainG.toLocaleString()}g)
                    </Text>
                    <View style={styles.tableHeaderRow}>
                      <Text style={[styles.popupTableCell, styles.tableHeader, { flex: 1.3 }]}>
                        단계
                      </Text>
                      <Text style={[styles.popupTableCell, styles.tableHeader]}>곡</Text>
                      <Text style={[styles.popupTableCell, styles.tableHeader]}>물(L)</Text>
                      <Text style={[styles.popupTableCell, styles.tableHeader]}>누룩</Text>
                      <Text style={[styles.popupTableCell, styles.tableHeader, { flex: 1.2 }]}>
                        가공
                      </Text>
                    </View>
                    {popupTradRatio.rows.map((row, idx) => (
                      <View key={`pr-${idx}`} style={styles.tableBodyRow}>
                        <Text style={[styles.popupTableCell, { flex: 1.3 }]}>{row.step}</Text>
                        <Text style={styles.popupTableCell}>{row.grainG.toLocaleString()}g</Text>
                        <Text style={styles.popupTableCell}>
                          {row.waterL !== null ? formatLiters(row.waterL) : '-'}
                        </Text>
                        <Text style={styles.popupTableCell}>
                          {row.nurukG !== null ? `${row.nurukG.toLocaleString()}g` : '-'}
                        </Text>
                        <Text style={[styles.popupTableCell, { flex: 1.2 }]}>{row.method}</Text>
                      </View>
                    ))}
                    <View style={styles.tableRatioRow}>
                      <Text style={[styles.popupTableCell, styles.ratioBold, { flex: 1.3 }]}>
                        곡대비 비율
                      </Text>
                      <Text style={[styles.popupTableCell, styles.ratioBold]}>1</Text>
                      <Text style={[styles.popupTableCell, styles.ratioBold]}>
                        {popupTradRatio.waterRatio}
                      </Text>
                      <Text style={[styles.popupTableCell, styles.ratioBold]}>
                        {popupTradRatio.nurukRatio}
                      </Text>
                      <Text style={[styles.popupTableCell, styles.ratioBold, { flex: 1.2 }]}>
                        자동계산
                      </Text>
                    </View>
                  </View>

                  <View style={styles.popupRatioBox}>
                    <View style={styles.vesselHeaderRow}>
                      <Text style={styles.popupRatioTitle}>📷 사진기록</Text>
                      <Text style={styles.vesselPctBadge}>
                        {(editingTradDraft.photos || []).length}장
                      </Text>
                    </View>

                    <View style={styles.photoActionRow}>
                      <TouchableOpacity
                        style={styles.photoActionBtn}
                        onPress={() => handlePickPopupPhoto('library')}
                      >
                        <Text style={styles.photoActionText}>🖼️ 갤러리 추가</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.photoActionBtn}
                        onPress={() => handlePickPopupPhoto('camera')}
                      >
                        <Text style={styles.photoActionText}>📸 사진 촬영</Text>
                      </TouchableOpacity>
                    </View>

                    {(editingTradDraft.photos || []).length === 0 ? (
                      <Text style={styles.photoEmptyText}>
                        이 기록의 사진기록을 추가해 보세요.
                      </Text>
                    ) : (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.photoStrip}
                      >
                        {(editingTradDraft.photos || []).map((photo, pIdx) => (
                          <View key={photo.id} style={styles.photoCard}>
                            <TouchableOpacity
                              activeOpacity={0.85}
                              onPress={() => {
                                const list = editingTradDraft.photos || [];
                                setPhotoPreview({ photos: list, index: pIdx });
                                requestAnimationFrame(() => {
                                  photoPagerRef.current?.scrollTo({
                                    x: pIdx * PHOTO_STAGE_WIDTH,
                                    animated: false,
                                  });
                                });
                              }}
                            >
                              <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                            </TouchableOpacity>
                            <View style={styles.photoMetaRow}>
                              <TouchableOpacity
                                onPress={() =>
                                  openCalendarForTarget(
                                    { mode: 'popup_photo_entry', photoId: photo.id },
                                    photo.date
                                  )
                                }
                              >
                                <Text style={styles.photoDateText}>📅 {photo.date}</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => handleDeletePopupPhoto(photo.id)}>
                                <Text style={styles.photoDelText}>✕</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))}
                      </ScrollView>
                    )}
                  </View>
                </View>
              ) : recipePopup?.kind === 'damgeum' ? (
                <View>
                  <Text style={styles.popupCompactLabel}>과일 종류</Text>
                  <View style={styles.popupReadBoxCompact}>
                    <Text style={styles.popupReadValCompact}>
                      {recipePopup.item.fruitName} ({recipePopup.item.liquorName})
                    </Text>
                  </View>

                  <View style={styles.popupGrid2}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.popupMiniSub}>과일 무게</Text>
                      <View style={styles.popupReadBoxCompact}>
                        <Text style={styles.popupReadValCompact}>{recipePopup.item.fruitKg} kg</Text>
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.popupMiniSub}>담금주 용량</Text>
                      <View style={styles.popupReadBoxCompact}>
                        <Text style={styles.popupReadValCompact}>{recipePopup.item.liquorL} L</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.popupGrid2}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.popupMiniSub}>담금/예상 도수</Text>
                      <View style={styles.popupReadBoxCompact}>
                        <Text style={styles.popupReadValCompact}>
                          {recipePopup.item.baseAbv}% → {recipePopup.item.expectedAbv}%
                        </Text>
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.popupMiniSub}>설탕 무게</Text>
                      <View style={styles.popupReadBoxCompact}>
                        <Text style={styles.popupReadValCompact}>
                          {recipePopup.item.sugarKg ?? '0'} kg
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.popupCompactLabel}>담근 날짜 / 건지는 날</Text>
                  <View style={styles.popupReadBoxCompact}>
                    <Text style={styles.popupReadValCompact}>
                      {recipePopup.item.brewDate} → {recipePopup.item.harvestDate} (예상{' '}
                      {recipePopup.item.expectedVolume}L)
                    </Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            {recipePopup?.kind === 'trad' && editingTradDraft ? (
              <View style={styles.popupFooterButtons}>
                <TouchableOpacity
                  style={styles.popupCompleteBtn}
                  onPress={handleCompleteFromPopup}
                  activeOpacity={0.85}
                >
                  <Text style={styles.popupCompleteBtnText}>완료</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.popupSaveBtn}
                  onPress={handleSavePopupTradEdit}
                  activeOpacity={0.85}
                >
                  <Text style={styles.popupSaveBtnText}>저장</Text>
                </TouchableOpacity>
              </View>
            ) : recipePopup?.kind === 'damgeum' ? (
              <View style={styles.popupFooterButtons}>
                <TouchableOpacity
                  style={styles.popupCompleteBtn}
                  onPress={handleCompleteFromPopup}
                  activeOpacity={0.85}
                >
                  <Text style={styles.popupCompleteBtnText}>완료</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F7F4',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  menuButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  menuIcon: { fontSize: 24, color: '#2C3E2D', fontWeight: 'bold' },
  recipeQuickBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  recipeQuickText: { fontSize: 20 },
  headerTitle: { fontSize: 19, fontWeight: '700', color: '#2C3E2D' },
  container: { flex: 1 },
  contentContainer: { padding: 16, paddingBottom: 32 },
  resultCard: { backgroundColor: '#2E5A36', borderRadius: 16, padding: 18, marginBottom: 16 },
  resultRow: { flexDirection: 'row', alignItems: 'center' },
  resultBox: { flex: 1, alignItems: 'center' },
  resultDivider: { width: 1, height: 44, backgroundColor: 'rgba(255,255,255,0.25)' },
  resultLabel: { color: '#D4E6D8', fontSize: 13, marginBottom: 4 },
  resultValue: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  tipToggleBtn: {
    marginTop: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
    alignItems: 'center',
  },
  tipToggleText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  tipContentBox: { marginTop: 10, backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14 },
  tipSectionTitle: { fontSize: 14, fontWeight: '700', color: '#2E5A36', marginBottom: 4 },
  tipSectionText: { fontSize: 13.5, color: '#333333', lineHeight: 20 },
  cautionBox: {
    marginTop: 10,
    backgroundColor: '#FFF8F6',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F5D0C5',
  },
  cautionTitle: { fontSize: 13.5, fontWeight: '700', color: '#B91C1C', marginBottom: 3 },
  cautionText: { fontSize: 13, color: '#4A2525', lineHeight: 19 },
  tradStatusCard: {
    backgroundColor: '#243E2B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  tradStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusLabelBlack: { fontSize: 13.5, fontWeight: '800', color: '#111827' },
  statusLabelCompact: { fontSize: 12.5, fontWeight: '800', color: '#111827' },
  dotBrewing: { color: '#0284C7', fontWeight: '900' },
  dotAged: { color: '#16A34A', fontWeight: '900' },
  tradBadge: {
    backgroundColor: '#9C5A2B',
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  dPlusGrid: { flexDirection: 'row', alignItems: 'center' },
  dPlusBox: { flex: 1, alignItems: 'center' },
  dPlusLabel: { color: '#C8DEC9', fontSize: 12, marginBottom: 3 },
  dPlusValue: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5E8E0',
  },
  inputLabel: { fontSize: 14, fontWeight: '700', color: '#2C3E2D', marginTop: 14, marginBottom: 6 },
  subLabel: { fontSize: 13, fontWeight: '600', color: '#4B5563', marginTop: 10, marginBottom: 4 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: '#2E5A36', borderColor: '#2E5A36' },
  segmentBtnText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  segmentBtnTextActive: { color: '#FFFFFF' },
  stageBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAF7',
    borderWidth: 1,
    borderColor: '#DFE7DA',
  },
  stageTitle: { fontSize: 15, fontWeight: '800', color: '#2E5A36', marginBottom: 6 },
  plainInput: {
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#222222',
  },
  processMethodRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
  processChipBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processChipText: { fontSize: 12, fontWeight: '700', color: '#4B5563' },
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#FAFBF9',
  },
  dropdownButtonText: { fontSize: 16, fontWeight: '700', color: '#222222' },
  placeholderDropdownText: { color: '#7A867B', fontWeight: '600' },
  selectedSeasonText: { fontSize: 12.5, color: '#2E5A36', marginTop: 2 },
  dropdownArrow: { fontSize: 13, color: '#555555' },
  dropdownList: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2EC',
  },
  dropdownItemText: { fontSize: 15, fontWeight: '600', color: '#222222' },
  dropdownItemSub: { fontSize: 12, color: '#666666' },
  inputWithUnit: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 14,
  },
  textInput: { flex: 1, fontSize: 15.5, paddingVertical: 10, color: '#222222' },
  unitText: { fontSize: 14.5, fontWeight: '700', color: '#5A6B5C', marginLeft: 8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateDisplayBtn: { justifyContent: 'center' },
  dateDisplayText: { fontSize: 15, fontWeight: '600', color: '#222222' },
  calendarBtn: {
    backgroundColor: '#2E5A36',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
  },
  calendarBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  todayBtn: {
    backgroundColor: '#E6EFE8',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
  },
  todayBtnText: { color: '#2E5A36', fontWeight: '700', fontSize: 13.5 },
  harvestBox: {
    marginTop: 14,
    backgroundColor: '#FFF8F0',
    borderWidth: 1,
    borderColor: '#F5D6B8',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  harvestLabel: { fontSize: 13, color: '#7C4A1E', fontWeight: '700' },
  harvestSubNote: { fontSize: 11.5, color: '#9C6635', marginTop: 2 },
  harvestDateText: { fontSize: 15, fontWeight: '800', color: '#C05621', marginLeft: 8 },
  checkRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  checkBoxBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
  },
  checkBoxBtnActive: { backgroundColor: '#EAF3EC', borderColor: '#2E5A36' },
  checkBoxText: { fontSize: 14, fontWeight: '700', color: '#4B5563' },
  checkBoxTextActive: { color: '#2E5A36' },
  ratioTableCard: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#D6DFD2',
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  ratioTableTitle: { fontSize: 13.5, fontWeight: '800', color: '#243E2B', marginBottom: 8 },
  tableHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2E5A36',
    paddingBottom: 4,
  },
  tableBodyRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
    paddingVertical: 5,
  },
  tableRatioRow: {
    flexDirection: 'row',
    backgroundColor: '#F2F7F3',
    paddingVertical: 5,
    marginTop: 2,
  },
  tableCell: { flex: 1, fontSize: 11.5, color: '#222222', textAlign: 'center' },
  tableHeader: { fontWeight: '800', color: '#2E5A36' },
  ratioBold: { fontWeight: '800', color: '#C05621' },
  vesselHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  vesselTitle: { fontSize: 13.5, fontWeight: '800', color: '#243E2B' },
  vesselPctBadge: { fontSize: 11.5, fontWeight: '700', color: '#2E5A36' },
  vesselChipScroll: { gap: 6, marginBottom: 10, paddingRight: 4 },
  vesselChipBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
  },
  vesselChipBtnActive: {
    backgroundColor: '#2E5A36',
    borderColor: '#2E5A36',
  },
  vesselChipText: { fontSize: 13, fontWeight: '800', color: '#374151' },
  vesselChipTextActive: { color: '#FFFFFF' },
  gaugeTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  gaugeFill: { height: '100%', borderRadius: 999 },
  gaugeSafe: { backgroundColor: '#2E5A36' },
  gaugeWarn: { backgroundColor: '#D97706' },
  gaugeDanger: { backgroundColor: '#DC2626' },
  vesselSummaryText: { fontSize: 12, color: '#374151', fontWeight: '600', marginTop: 7 },
  vesselWarningText: { fontSize: 12, fontWeight: '800', marginTop: 3 },
  warnSafeText: { color: '#2E5A36' },
  warnAmberText: { color: '#B45309' },
  warnDangerText: { color: '#B91C1C' },
  photoActionRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  photoActionBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
  },
  photoActionText: { fontSize: 12.5, fontWeight: '700', color: '#2E5A36' },
  photoEmptyText: { fontSize: 12, color: '#6B7280', paddingVertical: 6 },
  photoStrip: { gap: 8, paddingRight: 4 },
  photoCard: {
    width: 140,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE3D7',
    backgroundColor: '#FAFBF9',
    padding: 6,
  },
  photoThumb: { width: '100%', height: 96, borderRadius: 8, backgroundColor: '#EEF2EC' },
  photoMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 5,
  },
  photoDateText: { fontSize: 11, fontWeight: '700', color: '#2E5A36' },
  photoDelText: { fontSize: 12, fontWeight: '800', color: '#B91C1C', paddingHorizontal: 4 },
  photoPreviewCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
  },
  photoCounterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#4B5563',
    backgroundColor: '#EEF2EC',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  photoCarouselRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 10,
    gap: 6,
  },
  photoSideBtn: {
    width: 34,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3F6F4',
    borderWidth: 1,
    borderColor: '#D6DFD2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoSideSpacer: { width: 34 },
  photoSideBtnText: { color: '#2E5A36', fontSize: 20, fontWeight: '800', lineHeight: 24 },
  photoPreviewImage: { width: '100%', height: 320, borderRadius: 10 },
  photoDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  photoDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#CBD5C0',
  },
  photoDotActive: {
    width: 18,
    backgroundColor: '#2E5A36',
  },
  photoPreviewNote: { fontSize: 13.5, color: '#374151', fontWeight: '600' },
  saveButton: {
    marginTop: 18,
    backgroundColor: '#2E5A36',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  bottomNavBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#DFE4D9',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  bottomNavItem: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomNavItemActive: { backgroundColor: '#EAF3EC' },
  bottomNavIcon: { fontSize: 18, marginBottom: 2 },
  bottomNavImage: { width: 24, height: 24, marginBottom: 2, borderRadius: 6 },
  bottomNavLabel: { fontSize: 12.5, fontWeight: '600', color: '#6B7280' },
  bottomNavTextActive: { color: '#2E5A36', fontWeight: '800' },
  modalCenterOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  recipePopupCard: {
    width: '100%',
    maxWidth: 392,
    height: SCREEN_HEIGHT * 0.86,
    maxHeight: SCREEN_HEIGHT * 0.86,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D6DFD2',
    elevation: 10,
    zIndex: 1,
  },
  recipePopupScroll: { flex: 1 },
  recipePopupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 7,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  recipePopupTitle: { fontSize: 15, fontWeight: '800', color: '#243E2B' },
  recipePopupCloseHint: { fontSize: 11, color: '#6B7280', fontWeight: '700' },
  popupStatusBar: { marginBottom: 4 },
  popupCompactLabel: { fontSize: 12, fontWeight: '700', color: '#2C3E2D', marginTop: 6, marginBottom: 3 },
  popupSegRow: { flexDirection: 'row', gap: 5 },
  popupSegBtn: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
  },
  popupSegText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  popupStageBox: {
    marginTop: 7,
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAF7',
    borderWidth: 1,
    borderColor: '#DFE7DA',
  },
  popupStageTitle: { fontSize: 12.5, fontWeight: '800', color: '#2E5A36', marginBottom: 4 },
  popupGrid2: { flexDirection: 'row', gap: 6, marginTop: 4 },
  popupMiniSub: { fontSize: 10.5, fontWeight: '600', color: '#4B5563', marginTop: 3, marginBottom: 2 },
  popupReadBoxCompact: {
    borderWidth: 1,
    borderColor: '#D6DFD2',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  popupReadValCompact: { fontSize: 12.5, fontWeight: '700', color: '#222222' },
  popupEditInput: {
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 6,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#222222',
  },
  popupClearBtn: {
    backgroundColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  popupClearBtnText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  popupProcessRow: { flexDirection: 'row', gap: 5, marginTop: 7 },
  popupProcessChip: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupProcessText: { fontSize: 11, fontWeight: '700', color: '#4B5563' },
  popupRatioBox: {
    marginTop: 7,
    borderWidth: 1,
    borderColor: '#D6DFD2',
    borderRadius: 9,
    padding: 6,
    backgroundColor: '#FFFFFF',
  },
  popupRatioTitle: { fontSize: 11.5, fontWeight: '800', color: '#243E2B', marginBottom: 4 },
  popupTableCell: { flex: 1, fontSize: 10, color: '#222222', textAlign: 'center' },
  popupFooterButtons: { flexDirection: 'row', marginTop: 8, gap: 8 },
  popupSaveBtn: {
    flex: 1,
    backgroundColor: '#2E5A36',
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  popupSaveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  popupCompleteBtn: {
    flex: 1,
    backgroundColor: '#9C5A2B',
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  popupCompleteBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  recipePickerCard: {
    width: '100%',
    maxWidth: 390,
    maxHeight: SCREEN_HEIGHT * 0.84,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
  },
  recipeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 16,
  },
  recipeGridCard: {
    width: '48%',
    backgroundColor: '#FAFBF9',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E7DC',
  },
  recipeIllustrationBox: {
    height: 92,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FFF8EC',
    marginBottom: 8,
  },
  recipeCardImage: { width: '100%', height: '100%' },
  recipeCardTitle: { fontSize: 14.5, fontWeight: '800', color: '#222222' },
  recipeCardSeason: { fontSize: 11.5, color: '#2E5A36', marginTop: 2, fontWeight: '600' },
  recipeDetailCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: SCREEN_HEIGHT * 0.82,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
  },
  recipeDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  recipeDetailTitle: { fontSize: 18, fontWeight: '800', color: '#222222' },
  recipeDetailSeason: { fontSize: 12.5, color: '#2E5A36', fontWeight: '600', marginTop: 2 },
  recipeCloseText: { fontSize: 20, color: '#666666', fontWeight: '700' },
  recipeDetailHeroImage: { width: '100%', height: 150, borderRadius: 12, marginBottom: 10 },
  guideSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2E5A36',
    marginTop: 4,
    marginBottom: 4,
  },
  recipeSummaryText: { fontSize: 13.5, color: '#374151', lineHeight: 21, marginBottom: 10 },
  stepItemCard: {
    backgroundColor: '#FAFBF9',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E5E8E0',
    marginBottom: 8,
  },
  stepTitle: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  stepDesc: { fontSize: 13, color: '#374151', marginTop: 2, lineHeight: 19 },
  recipeDoneBtn: {
    marginTop: 8,
    backgroundColor: '#2E5A36',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  recipeDoneText: { color: '#FFFFFF', fontWeight: '700' },
  calendarModalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
  },
  calendarSubCaption: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2E5A36',
    textAlign: 'center',
    marginBottom: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calNavBtn: { padding: 8, borderRadius: 8, backgroundColor: '#F0F4EE' },
  calNavText: { fontSize: 15, fontWeight: '700', color: '#2E5A36' },
  calHeaderTitle: { fontSize: 18, fontWeight: '800', color: '#222222' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  dayCellSelected: { backgroundColor: '#2E5A36' },
  dayCellText: { fontSize: 14, fontWeight: '600', color: '#222222' },
  dayCellTextSelected: { color: '#FFFFFF', fontWeight: '800' },
  calendarFooter: { flexDirection: 'row', gap: 10, marginTop: 12 },
  calTodaySelectBtn: {
    flex: 1,
    backgroundColor: '#E6EFE8',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  calTodaySelectText: { color: '#2E5A36', fontWeight: '700', fontSize: 13.5 },
  calCloseBtn: {
    flex: 1,
    backgroundColor: '#EEEEEE',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  calCloseText: { color: '#444444', fontWeight: '700', fontSize: 13.5 },
  memoModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
  },
  memoModalTitle: { fontSize: 18, fontWeight: '800', color: '#2C3E2D' },
  memoModalSub: { fontSize: 13, color: '#666666', marginTop: 3, marginBottom: 12 },
  memoInput: {
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    padding: 12,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  memoModalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  memoCancelBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, backgroundColor: '#EEE' },
  memoCancelText: { color: '#444', fontWeight: '700' },
  memoSaveBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10, backgroundColor: '#2E5A36' },
  memoSaveText: { color: '#FFF', fontWeight: '700' },
  drawerOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.45)' },
  drawerContainer: {
    width: '86%',
    maxWidth: 360,
    flex: 1,
    maxHeight: SCREEN_HEIGHT,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 20) + 8 : 44,
    paddingHorizontal: 10,
  },
  drawerBackdrop: { flex: 1 },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  drawerTitle: { fontSize: 18, fontWeight: '800', color: '#2C3E2D' },
  drawerClose: { fontSize: 22, color: '#555', padding: 4 },
  drawerSectionHeader: {
    marginTop: 10,
    marginBottom: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F2F6F3',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  drawerSectionTitle: { fontSize: 15, fontWeight: '700', color: '#2E5A36' },
  sectionPlusMinusIcon: { fontSize: 20, fontWeight: '800', color: '#2E5A36' },
  completedGroupBox: {
    paddingLeft: 6,
    marginBottom: 8,
  },
  completedSubHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 7,
    backgroundColor: '#FAFBF9',
    borderWidth: 1,
    borderColor: '#E2E7DC',
    marginBottom: 5,
  },
  completedSubTitle: { fontSize: 13.5, fontWeight: '700', color: '#374151' },
  completedSubIcon: { fontSize: 17, fontWeight: '800', color: '#4B5563' },
  journalList: { flex: 1 },
  journalCard: {
    borderWidth: 1,
    borderColor: '#DCE3D7',
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#FAFBF9',
    overflow: 'hidden',
  },
  journalSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 44,
    paddingHorizontal: 6,
    gap: 4,
  },
  tradHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minWidth: 0,
  },
  tradSeqInput: {
    width: 34,
    marginLeft: -2,
    paddingHorizontal: 2,
    height: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 6,
    paddingVertical: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#2E5A36',
    textAlign: 'center',
  },
  tradNameSlotInput: {
    width: 74,
    height: 30,
    backgroundColor: '#E9ECE6',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#222222',
  },
  journalSummaryText: { fontSize: 13.5, fontWeight: '700', color: '#222222' },
  plusMinusIcon: { fontSize: 18, fontWeight: '800', color: '#2E5A36' },
  journalDetailBox: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#E6ECE2',
    backgroundColor: '#FFFFFF',
  },
  stageBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
    gap: 6,
  },
  vesselMiniTag: { fontSize: 11, fontWeight: '800', color: '#2E5A36' },
  journalDetailLine: { fontSize: 12.5, color: '#333333', marginBottom: 3 },
  harvestLineRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  inlineCalendarBtn: { marginBottom: 3, paddingHorizontal: 3 },
  inlineCalendarIcon: { fontSize: 14 },
  bellToggleBtn: { marginBottom: 3, paddingHorizontal: 3 },
  bellIcon: { fontSize: 15 },
  bellActive: { opacity: 1, color: '#EAB308' },
  bellInactive: { opacity: 0.45, color: '#9CA3AF' },
  elapsedDaysLine: { fontSize: 12.5, color: '#2E5A36', fontWeight: '700', marginTop: 2 },
  journalDetailSub: { fontSize: 11.5, color: '#666666', marginTop: 3, lineHeight: 16 },
  memoSavedBox: {
    marginTop: 6,
    padding: 8,
    borderRadius: 7,
    backgroundColor: '#F7F9F4',
    borderWidth: 1,
    borderColor: '#E2E8DD',
  },
  memoSavedLabel: { fontSize: 11, fontWeight: '700', color: '#2E5A36', marginBottom: 2 },
  memoSavedText: { fontSize: 12.5, color: '#2B2B2B', lineHeight: 17 },
  journalActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  memoIconBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#E6EFE8' },
  memoIconBtnText: { color: '#2E5A36', fontSize: 11.5, fontWeight: '700' },
  restoreBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#DBEAFE' },
  restoreBtnText: { color: '#1D4ED8', fontSize: 11.5, fontWeight: '700' },
  deleteBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#FEE2E2' },
  deleteBtnText: { color: '#B91C1C', fontSize: 11.5, fontWeight: '600' },
});
