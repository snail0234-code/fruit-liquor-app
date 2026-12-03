import React, { useState, useEffect, useMemo } from 'react';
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
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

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
}

const STORAGE_KEY = '@fruit_liquor_journal_v2';
const LEGACY_KEYS = ['@fruit_liquor_journal_v1', '@fruit_liquor_journal'];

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
    caution:
      '표면의 잔털을 베이킹소다나 굵은소금으로 깨끗이 씻어 물기를 완전히 말린 뒤 담그세요. 씨앗 속 아미그달린 성분이 과도하게 우러나지 않도록 90~100일 뒤에는 반드시 열매를 건져내야 합니다.',
    flavorProfile: {
      high: '야생 복숭아 특유의 화사하고 짙은 꽃향기가 고도수 알코올에 선명하게 우러나며 깔끔하게 떨어집니다.',
      medium: '새콤달콤한 과육의 산미와 은은한 복숭아 향이 조화롭게 어우러집니다.',
      low: '부드럽고 가벼운 과실주 느낌으로 식전주로 즐기기 좋습니다.',
    },
  },
  {
    name: '건대추',
    liquorName: '건대추주',
    season: '연중 판매 (햇대추 건조: 10월~11월)',
    recLiquorL: '4.0',
    recAbv: '50',
    recSugarKg: '0',
    bulkVolumePerKg: 2.1,
    moistureRate: 0.05,
    harvestDays: 180,
    caution:
      '건대추는 무게 대비 부피가 크고 술을 흡수하므로 여유 있는 병을 선택하세요. 겉주름 사이 먼지를 젖은 행주로 닦거나 빠르게 헹군 뒤 하루 이상 바짝 말려야 곰팡이나 탁해짐을 막을 수 있습니다.',
    flavorProfile: {
      high: '설탕 없이도 건대추 특유의 농축된 단맛과 깊은 한방·캐러멜 풍미가 묵직하고 진하게 우러납니다.',
      medium: '구수하고 달큰한 대추 향이 부드럽게 배어나 목넘김이 편안합니다.',
      low: '은은한 대추 향이 감도는 순한 약주 느낌으로 완성됩니다.',
    },
  },
  {
    name: '금귤',
    liquorName: '금귤주',
    season: '11월 ~ 3월 (겨울~초봄)',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.15',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.5,
    harvestDays: 90,
    caution:
      '껍질째 담그므로 잔류 농약 제거를 위해 식초물이나 베이킹소다로 꼼꼼히 세척 후 물기를 완벽히 제거하세요. 이쑤시개로 2~3군데 구멍을 내거나 반으로 자르면 향이 훨씬 잘 우러납니다.',
    flavorProfile: {
      high: '껍질의 상큼한 시트러스 오일 향과 쌉쌀달콤한 풍미가 고도수에 선명하게 살아납니다.',
      medium: '상큼한 감귤 향과 부드러운 단맛이 조화를 이루어 식전주나 탄산수 하이볼로 훌륭합니다.',
      low: '가볍고 산뜻한 오렌지·감귤 리큐르처럼 부드럽게 즐길 수 있습니다.',
    },
  },
  {
    name: '대추',
    liquorName: '대추주',
    season: '9월 ~ 10월 (생대추 출하기)',
    recLiquorL: '2.0',
    recAbv: '35',
    recSugarKg: '0',
    bulkVolumePerKg: 1.35,
    moistureRate: 0.25,
    harvestDays: 180,
    caution:
      '생대추는 흠집이나 벌레 먹은 부분을 철저히 골라내야 숙성 중 과육이 무르거나 술이 탁해지지 않습니다. 포크나 칼집을 살짝 내어 담그면 추출이 잘 됩니다.',
    flavorProfile: {
      high: '생대추의 은은한 단맛과 깔끔한 과실 향이 고도수에 정갈하게 우러납니다.',
      medium: '부드러운 단향과 깔끔한 바디감이 살아나 부담 없이 마시기 좋습니다.',
      low: '가볍고 달큰한 풍미의 순한 과실주가 됩니다.',
    },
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
    caution:
      '돌배 씨앗에는 미량의 시안화합물(아미그달린)이 있으므로 통째로 6개월 이상 오래 두지 말거나, 씨방(심지)을 제거하고 과육과 껍질 위주로 담그면 떫은맛 없이 깔끔하게 숙성됩니다.',
    flavorProfile: {
      high: '돌배의 시원하고 청량한 배즙 향과 은은한 산미가 고도수와 만나 깊은 여운을 남깁니다.',
      medium: '달콤하고 시원한 배 특유의 풍미가 부드럽게 퍼집니다.',
      low: '수분이 많이 우러나 산뜻하고 청량한 과실주로 완성됩니다.',
    },
  },
  {
    name: '매실',
    liquorName: '매실주',
    season: '5월 말 ~ 6월 중순 (망종 전후)',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.2',
    bulkVolumePerKg: 1.1,
    moistureRate: 0.6,
    harvestDays: 90,
    caution:
      '꼭지(이물질)를 이쑤시개로 반드시 제거해야 쓴맛과 탁해짐을 줄일 수 있습니다. 또한 씨앗의 아미그달린 성분이 우러나지 않도록 담근 지 90~100일째에는 매실을 꼭 건져내세요.',
    flavorProfile: {
      high: '청매실의 풋풋하고 상큼한 산미가 변질 없이 깔끔하고 쨍하게 추출됩니다.',
      medium: '새콤달콤한 전통 매실주 특유의 균형 잡힌 맛과 향이 살아납니다.',
      low: '도수가 낮아 가볍고 상큼하게 즐기기 좋으나 직사광선을 피해 서늘하게 보관하세요.',
    },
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
    caution:
      '껍질 표면의 끈적한 정유 성분에 좋은 향이 모여 있으므로 껍질을 벗기지 말고 가볍게 씻어 물기를 말린 뒤 얇게 편 썰어 담그세요. 씨앗은 떫은맛이 강하므로 제거하는 것이 좋습니다.',
    flavorProfile: {
      high: '모과 껍질의 강렬하고 향긋한 아로마와 쌉쌀한 풍미가 황금빛으로 깊게 우러납니다.',
      medium: '향긋한 모과 향과 은은한 떫은맛이 어우러져 깊은 풍미를 냅니다.',
      low: '향긋함이 부드럽게 퍼지며 목넘김이 순한 모과주가 됩니다.',
    },
  },
  {
    name: '무화과',
    liquorName: '무화과주',
    season: '8월 ~ 11월 (제철: 8~10월)',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.65,
    harvestDays: 60,
    caution:
      '무화과는 과육이 매우 연해 쉽게 부서지고 술이 탁해질 수 있습니다. 물로 오래 씻지 말고 젖은 키친타월로 닦은 뒤 꼭지를 자르고 반으로만 갈라 담그며, 60일 전후로 빠르게 걸러주세요.',
    flavorProfile: {
      high: '무화과의 농밀한 단맛과 독특한 크리미한 향이 고도수 속에서 깔끔하게 잡힙니다.',
      medium: '부드럽고 달콤한 과육의 풍미가 은은하게 녹아듭니다.',
      low: '수분 함량이 높아 순하고 달콤한 디저트 와인 같은 느낌을 줍니다.',
    },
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
    caution:
      '열매가 무르기 쉬우므로 흐르는 물에 재빨리 헹군 뒤 채반에서 물기를 충분히 빼주세요. 수분 함량이 매우 높아 도수가 크게 떨어지므로 30도 이상 담금주를 쓰는 것이 안전합니다.',
    flavorProfile: {
      high: '진한 루비빛 색감과 베리류 특유의 묵직한 산미, 깊은 풍미가 선명하게 살아납니다.',
      medium: '새콤달콤한 복분자 과즙과 술의 조화가 가장 안정적으로 어우러집니다.',
      low: '과즙 비율이 높아 진하고 부드러운 과실주 풍미가 납니다.',
    },
  },
  {
    name: '비파',
    liquorName: '비파주',
    season: '5월 말 ~ 6월 (초여름)',
    recLiquorL: '1.8',
    recAbv: '35',
    recSugarKg: '0.1',
    bulkVolumePerKg: 1.15,
    moistureRate: 0.55,
    harvestDays: 120,
    caution:
      '비파 껍질의 솜털을 부드럽게 닦아내고 물기를 말린 뒤 담그세요. 씨앗을 함께 넣으면 아몬드 비슷한 향이 나지만 오래 두면 아미그달린이 우러나므로 3~4개월 뒤에는 꼭 건져내세요.',
    flavorProfile: {
      high: '비파 특유의 살구와 배를 합친 듯한 우아한 향과 은은한 아몬드 뉘앙스가 깊게 배어납니다.',
      medium: '부드러운 단맛과 은은한 과일 향이 조화롭게 어우러집니다.',
      low: '가볍고 산뜻한 과일 향이 돋보이는 순한 술이 됩니다.',
    },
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
    caution:
      '너무 물렁하게 완숙된 살구는 숙성 중 과육이 풀어져 술이 탁해집니다. 단단하고 향이 좋은 살구를 골라 물기를 완전히 말린 뒤 담그고, 90일 무렵에 열매를 건져내세요.',
    flavorProfile: {
      high: '잘 익은 살구의 화사한 향기와 상큼한 산미가 선명하고 깔끔하게 추출됩니다.',
      medium: '달콤새콤한 살구 과즙의 풍미와 부드러운 알코올감이 잘 어울립니다.',
      low: '산뜻하고 가벼운 과일 향이 살아나 부담 없이 즐기기 좋습니다.',
    },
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
    caution:
      '오디는 수분이 많고 당도가 높아 저도수로 담그면 발효·변질되기 쉽습니다. 30도 이상 담금주를 사용하고, 꼭지 부분을 다듬은 뒤 물기를 잘 말려 담그세요.',
    flavorProfile: {
      high: '검붉은 오디의 묵직한 단맛과 깊은 바디감이 고도수와 만나 와인처럼 진하게 숙성됩니다.',
      medium: '부드러운 단맛과 은은한 베리 향이 조화롭게 어우러집니다.',
      low: '과즙이 풍부하게 우러나 달콤하고 순한 과실주가 됩니다.',
    },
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
    caution:
      '자두는 과즙(수분)이 매우 많아 최종 도수가 크게 낮아집니다. 25도 이하 술로 담그면 변질 위험이 높으니 반드시 35도 이상 담금주를 사용하고, 90일 뒤 씨와 과육을 건져내세요.',
    flavorProfile: {
      high: '자두 껍질의 상큼한 산미와 붉은 빛깔이 고도수에 깔끔하게 우러나 뒷맛이 개운합니다.',
      medium: '새콤달콤한 자두 과즙과 술이 어우러져 화사한 풍미를 냅니다.',
      low: '수분이 많아 도수가 많이 낮아지므로 가볍고 상큼하게 마시기 좋습니다.',
    },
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

  return {
    totalFillL: rawTotalL.toFixed(2),
    recommendation,
  };
};

async function registerForNotificationsAsync() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('harvest-reminder', {
      name: '담금주 거르는 날 알림',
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

export default function App() {
  const initialFruit = FRUITS.find((f) => f.name === '매실') || FRUITS[0];

  const [selectedFruit, setSelectedFruit] = useState<FruitInfo>(initialFruit);
  const [fruitDropdownOpen, setFruitDropdownOpen] = useState(false);
  const [fruitKg, setFruitKg] = useState('1.0');
  const [liquorL, setLiquorL] = useState(initialFruit.recLiquorL);
  const [baseAbv, setBaseAbv] = useState(initialFruit.recAbv);
  const [sugarKg, setSugarKg] = useState(initialFruit.recSugarKg);
  const [brewDate, setBrewDate] = useState(getTodayString());

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const [tipExpanded, setTipExpanded] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [expandedJournalIds, setExpandedJournalIds] = useState<Record<string, boolean>>({});

  const [memoModalVisible, setMemoModalVisible] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [editingLiquorLabel, setEditingLiquorLabel] = useState('');
  const [memoDraft, setMemoDraft] = useState('');

  useEffect(() => {
    const initAppData = async () => {
      try {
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
        }));

        const sortedList = sortJournalsByBrewDateAsc(normalizedList);
        if (migrated) {
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sortedList));
        }
        setJournals(sortedList);
      } catch (e) {
        console.error('숙성일지 불러오기 실패:', e);
      }
    };
    initAppData();
  }, []);

  const openCalendarModal = () => {
    const base = parseDateString(brewDate);
    setCalYear(base.getFullYear());
    setCalMonth(base.getMonth());
    setCalendarOpen(true);
  };

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [calYear, calMonth]);

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleSelectCalendarDay = (day: number) => {
    const picked = new Date(calYear, calMonth, day);
    setBrewDate(formatDate(picked));
    setCalendarOpen(false);
  };

  const handleSelectFruit = (fruit: FruitInfo) => {
    setSelectedFruit(fruit);
    setFruitKg('1.0');
    setLiquorL(fruit.recLiquorL);
    setBaseAbv(fruit.recAbv);
    setSugarKg(fruit.recSugarKg);
    setFruitDropdownOpen(false);
  };

  const calcResult = useMemo(() => {
    const fKg = parseFloat(fruitKg) || 0;
    const lL = parseFloat(liquorL) || 0;
    const abv = parseFloat(baseAbv) || 0;
    const sKg = parseFloat(sugarKg) || 0;

    const pureAlcohol = lL * (abv / 100);
    const extractedWater = fKg * selectedFruit.moistureRate;
    const sugarVolume = sKg * 0.62;

    const finalVolume = lL + extractedWater + sugarVolume;
    const finalAbvNum = finalVolume > 0 ? (pureAlcohol / finalVolume) * 100 : 0;

    const fruitActualVolume = fKg * selectedFruit.bulkVolumePerKg;
    const jarInfo = getBottleRecommendation(fruitActualVolume, lL, sugarVolume);

    let baseFlavor = selectedFruit.flavorProfile.medium;
    if (abv >= 35) {
      baseFlavor = selectedFruit.flavorProfile.high;
    } else if (abv < 25) {
      baseFlavor = selectedFruit.flavorProfile.low;
    }

    const sugarRatioToFruit = fKg > 0 ? sKg / fKg : 0;
    let sugarFlavorNote = '';
    if (sKg <= 0) {
      sugarFlavorNote =
        '설탕을 넣지 않은 무가당 레시피로, 단맛 없이 드라이하고 깔끔하며 과일 본연의 향과 알코올 풍미가 직관적으로 살아납니다.';
    } else if (sugarRatioToFruit <= 0.15) {
      sugarFlavorNote = `과일 대비 약 ${Math.round(sugarRatioToFruit * 100)}%의 소량 설탕이 들어가 떫거나 쓴맛을 부드럽게 감싸주고 은은한 감칠맛만 더해줍니다.`;
    } else if (sugarRatioToFruit <= 0.35) {
      sugarFlavorNote = `과일 대비 약 ${Math.round(sugarRatioToFruit * 100)}%의 설탕이 녹아들어 새콤달콤한 밸런스가 잘 잡힌 전통 과실주 스타일의 맛이 납니다.`;
    } else {
      sugarFlavorNote = `설탕 비율(${Math.round(sugarRatioToFruit * 100)}%)이 높아 묵직하고 달콤한 리큐르 스타일이 되며, 얼음이나 탄산수를 타서 마시기에 아주 좋습니다.`;
    }

    const cautionList: string[] = [];
    if (finalAbvNum > 0 && finalAbvNum < 20) {
      cautionList.push(
        `⚠️ 예상 최종 도수(${finalAbvNum.toFixed(1)}%)가 20% 미만으로 낮습니다. 과일 수분으로 희석되면서 잡균 번식이나 곰팡이·산패(변질) 위험이 크므로 담금주 도수를 높이거나 냉장 보관하세요.`
      );
    } else if (abv < 25) {
      cautionList.push(
        `⚠️ 25도 미만의 낮은 담금주를 사용하면 과일 수분이 빠져나오며 도수가 급격히 낮아져 변질될 수 있습니다. 30~35도 이상 담금주를 권장합니다.`
      );
    }

    if (sKg > 0 && lL > 0 && sKg / lL > 0.4) {
      cautionList.push(
        '⚠️ 설탕량이 많아 바닥에 설탕이 가라앉아 굳을 수 있으니, 첫 1~2주 동안은 병을 가볍게 흔들어 설탕이 잘 녹도록 해주세요.'
      );
    }

    cautionList.push(`• ${selectedFruit.caution}`);

    const harvestDate = addDays(brewDate, selectedFruit.harvestDays);

    return {
      finalAbv: finalAbvNum.toFixed(1),
      finalVolume: finalVolume.toFixed(2),
      fruitActualVolume: fruitActualVolume.toFixed(2),
      sugarVolume: sugarVolume.toFixed(2),
      totalFillL: jarInfo.totalFillL,
      bottleRecommendation: jarInfo.recommendation,
      expectedTaste: `${baseFlavor}\n\n${sugarFlavorNote}`,
      cautionText: cautionList.join('\n\n'),
      harvestDate,
    };
  }, [fruitKg, liquorL, baseAbv, sugarKg, selectedFruit, brewDate]);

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
      if (triggerDate.getTime() <= Date.now()) {
        return undefined;
      }

      const notificationId = await Notifications.scheduleNotificationAsync({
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

      return notificationId;
    } catch (e) {
      console.error('알림 예약 오류:', e);
      return undefined;
    }
  };

  // 각 항목별 종 모양(🔔)을 눌러 개별 알림 켜기 / 끄기
  const handleToggleItemAlarm = async (target: JournalEntry) => {
    const currentlyActive = target.alarmEnabled ?? Boolean(target.notificationId);

    if (currentlyActive) {
      // 알림 끄기 -> 회색 종 표시
      if (target.notificationId) {
        try {
          await Notifications.cancelScheduledNotificationAsync(target.notificationId);
        } catch (e) {}
      }

      const updated = journals.map((item) =>
        item.id === target.id
          ? { ...item, alarmEnabled: false, notificationId: undefined }
          : item
      );
      setJournals(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } else {
      // 알림 켜기 -> 원래 색 종 표시
      const granted = await registerForNotificationsAsync();
      if (!granted) {
        Alert.alert(
          '알림 권한 필요',
          '휴대폰 설정에서 담금주 계산기 알림 권한을 허용해 주세요.'
        );
        return;
      }

      const newNotifId = await scheduleHarvestNotification(
        target.liquorName,
        target.harvestDate
      );

      const updated = journals.map((item) =>
        item.id === target.id
          ? { ...item, alarmEnabled: true, notificationId: newNotifId }
          : item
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

  const handleSaveJournal = async () => {
    if (!brewDate.trim()) {
      Alert.alert('알림', '담근 날짜를 선택해 주세요.');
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
    };

    const updated = sortJournalsByBrewDateAsc([...journals, newEntry]);
    setJournals(updated);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      const alarmMsg = notificationId
        ? `\n🔔 거르는 날(${calcResult.harvestDate} 오전 9시) 상단바 알림이 예약되었습니다.`
        : '';
      Alert.alert(
        '저장 완료',
        `${newEntry.liquorName} 기록이 저장되었습니다.\n왼쪽 상단 메뉴(☰)에서 확인할 수 있습니다.${alarmMsg}`
      );
    } catch (e) {
      Alert.alert('오류', '저장에 실패했습니다.');
    }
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

  const toggleJournalItem = (id: string) => {
    setExpandedJournalIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleOpenMemoModal = (item: JournalEntry) => {
    setEditingJournalId(item.id);
    setEditingLiquorLabel(`${item.liquorName} (${item.brewDate})`);
    setMemoDraft(item.memo || '');
    setMemoModalVisible(true);
  };

  const handleSaveMemo = async ()
