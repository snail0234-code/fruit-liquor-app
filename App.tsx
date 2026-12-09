import React, { useState, useEffect, useMemo, useRef } from 'react';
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
}

type ActiveTab = 'calculator' | 'recipes';
type CalendarTarget =
  | { mode: 'brew' }
  | { mode: 'harvest'; journalId: string; liquorName: string };

const STORAGE_KEY = '@fruit_liquor_journal_v2';
const LEGACY_KEYS = ['@fruit_liquor_journal_v1', '@fruit_liquor_journal'];
const SCREEN_HEIGHT = Dimensions.get('window').height;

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
      {
        title: '세척 및 잔털 제거',
        description:
          '개복숭아 표면에 묻은 잔털과 이물질을 베이킹소다나 굵은소금으로 부드럽게 문질러 씻은 뒤 찬물에 여러 번 헹굽니다.',
      },
      {
        title: '완전 건조',
        description:
          '채반에 펼쳐 물기를 빼고 키친타월로 닦은 뒤 바람이 잘 통하는 곳에서 겉 물기가 완전히 마를 때까지 말립니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '소독해 말린 유리병에 개복숭아와 설탕을 넣고 35도 담금주를 부어 밀봉합니다.',
        waitNote: '약 90일 숙성 후 과일 건지기',
      },
      {
        title: '거르기 및 후숙',
        description:
          '90일 전후로 열매와 씨앗을 건져내고 여과지로 한 번 걸러 서늘한 곳에서 후숙합니다.',
      },
    ],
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
    summary: '무가당 고도수로 깊고 진한 단향과 묵직한 바디감을 내는 담금주',
    steps: [
      {
        title: '건대추 선별 및 닦기',
        description:
          '상처나 이물질이 없는 건대추를 고른 뒤 젖은 면보나 행주로 주름 사이 먼지를 닦아내고 흐르는 물에 빠르게 헹굽니다.',
      },
      {
        title: '충분한 건조',
        description:
          '수분이 남지 않도록 채반이나 건조망에서 겉표면을 바짝 말립니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '부피가 크므로 여유 있는 유리병에 건대추를 담고 50도 담금주를 붓습니다. 초기에는 하루 1회 병을 가볍게 뒤집어 고르게 적셔줍니다.',
        waitNote: '약 180일 숙성',
      },
      {
        title: '거르기 및 보관',
        description:
          '충분히 우러난 뒤 대추를 건져내고 맑게 가라앉힌 뒤 보관합니다.',
      },
    ],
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
    summary: '껍질째 담아 상큼한 시트러스 향과 쌉쌀달콤함을 즐기는 담금주',
    steps: [
      {
        title: '껍질 세척 및 물기 제거',
        description:
          '식초물이나 베이킹소다 물에 금귤을 씻어 껍질의 잔류물을 제거한 뒤 깨끗한 물로 헹구고 물기를 완전히 말립니다.',
      },
      {
        title: '구멍 내기 또는 반 자르기',
        description:
          '이쑤시개로 껍질에 2~3군데 구멍을 내거나 반으로 갈라 과즙과 향이 술에 잘 배어들게 합니다.',
      },
      {
        title: '병에 담고 숙성',
        description:
          '유리병에 금귤과 설탕을 넣고 35도 담금주를 부어 밀봉한 뒤 서늘한 곳에 둡니다.',
        waitNote: '약 90일 숙성 후 건지기',
      },
    ],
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
    summary: '생대추의 은은한 단향과 깔끔한 풍미를 담은 가을 담금주',
    steps: [
      {
        title: '생대추 세척 및 물기 제거',
        description:
          '흠집 없는 생대추를 고른 뒤 흐르는 물에 가볍게 씻고 물기를 털어 완전히 말립니다.',
      },
      {
        title: '칼집 또는 구멍 내기',
        description:
          '껍질에 포크로 구멍을 내거나 칼집을 살짝 내면 대추 맛이 술에 더 고르게 우러납니다.',
      },
      {
        title: '병에 담고 숙성',
        description:
          '소독한 유리병에 생대추를 넣고 35도 담금주를 부어 밀봉한 뒤 숙성합니다.',
        waitNote: '약 180일 숙성',
      },
    ],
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
    summary: '시원하고 청량한 돌배 풍미와 깔끔한 뒷맛이 특징인 담금주',
    steps: [
      {
        title: '돌배 세척 및 손질',
        description:
          '돌배를 깨끗이 씻어 물기를 뺀 뒤 먹기 좋은 크기로 썰고, 원한다면 씨방 부분을 정리합니다.',
      },
      {
        title: '표면 건조',
        description:
          '수분이 남지 않도록 키친타월로 닦고 바람에 충분히 말립니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '유리병에 돌배를 담고 50도 담금주를 부어 공기가 통하지 않게 밀봉합니다.',
        waitNote: '약 180일 숙성',
      },
      {
        title: '거르기',
        description:
          '숙성 기간이 지나면 과육을 걸러내고 맑은 술만 병에 옮겨 보관합니다.',
      },
    ],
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
    summary: '새콤하고 깔끔한 전통 매실주의 균형 잡힌 맛을 내는 기본 레시피',
    steps: [
      {
        title: '꼭지 제거 및 세척',
        description:
          '이쑤시개로 매실 꼭지를 떼어낸 뒤 흐르는 물에 깨끗이 씻습니다.',
      },
      {
        title: '물기 완전 제거',
        description:
          '채반에 받쳐 물기를 뺀 뒤 키친타월로 꼼꼼히 닦아 물기를 남기지 않습니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '소독한 유리병에 매실과 설탕을 층층이 담고 35도 담금주를 부어 밀봉합니다.',
        waitNote: '약 90일 숙성 후 매실 건지기',
      },
      {
        title: '매실 건져내기',
        description:
          '90~100일째 매실을 건져낸 뒤 숙성액을 맑게 가라앉혀 즐깁니다.',
      },
    ],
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
    summary: '황금빛 색감과 진한 모과 향이 매력적인 가을·겨울 담금주',
    steps: [
      {
        title: '껍질째 세척',
        description:
          '향이 풍부한 껍질을 유지하면서 표면 먼지를 씻어내고 물기를 완전히 말립니다.',
      },
      {
        title: '얇게 편 썰기',
        description:
          '단단한 모과를 얇게 슬라이스하고 씨앗 부분은 제거해 떫은맛을 줄입니다.',
      },
      {
        title: '병에 담고 숙성',
        description:
          '유리병에 모과와 설탕을 담고 35도 담금주를 부어 서늘하고 어두운 곳에 둡니다.',
        waitNote: '약 120일 숙성 후 건지기',
      },
    ],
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
    summary: '부드럽고 농밀한 단향과 크리미한 풍미가 돋보이는 담금주',
    steps: [
      {
        title: '가볍게 닦아 손질하기',
        description:
          '과육이 쉽게 풀어지므로 물에 오래 담그지 말고 젖은 키친타월로 닦은 뒤 꼭지를 다듬고 반으로 가릅니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '과육이 으깨지지 않도록 조심히 병에 넣고 35도 담금주를 살살 부어 밀봉합니다.',
        waitNote: '약 60일 숙성 후 빠르게 건지기',
      },
      {
        title: '거르기',
        description:
          '60일 전후로 과육을 걸러내어 탁해지지 않게 깔끔하게 분리합니다.',
      },
    ],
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
    summary: '짙은 루비빛 색감과 베리 특유의 산미가 살아나는 여름 담금주',
    steps: [
      {
        title: '빠르게 헹구고 물기 빼기',
        description:
          '무르기 쉬운 복분자를 흐르는 물에 살짝 헹군 뒤 채반에서 물기를 충분히 뺍니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '유리병에 복분자와 설탕을 담고 30도 이상 담금주를 부어 밀봉합니다.',
        waitNote: '약 60일 숙성 후 건지기',
      },
      {
        title: '거르기 및 보관',
        description:
          '열매를 걸러낸 뒤 맑은 액을 병에 담아 서늘하게 보관합니다.',
      },
    ],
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
    summary: '살구와 배를 닮은 우아한 과일 향이 은은하게 우러나는 담금주',
    steps: [
      {
        title: '솜털 닦기 및 세척',
        description:
          '비파 껍질의 솜털을 부드럽게 닦아내고 씻은 뒤 물기를 완전히 말립니다.',
      },
      {
        title: '병에 담고 숙성',
        description:
          '소독된 병에 비파와 소량의 설탕을 넣고 35도 담금주를 부어 밀봉합니다.',
        waitNote: '약 120일 숙성 후 열매 건지기',
      },
      {
        title: '거르기',
        description:
          '정해진 숙성 기간 뒤 열매를 건져내고 맑게 가라앉혀 마십니다.',
      },
    ],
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
    summary: '화사한 살구 향기와 상큼한 산미가 깔끔하게 어우러지는 담금주',
    steps: [
      {
        title: '단단한 살구 선별 및 세척',
        description:
          '너무 물러지지 않고 향이 좋은 살구를 골라 가볍게 씻은 뒤 물기를 완전히 말립니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '유리병에 살구와 설탕을 넣고 35도 담금주를 부어 밀봉합니다.',
        waitNote: '약 90일 숙성 후 건지기',
      },
      {
        title: '거르기',
        description:
          '90일 무렵 과육을 건져내고 여과지로 깔끔하게 걸러냅니다.',
      },
    ],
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
    summary: '검붉은 오디의 묵직한 단맛과 깊은 바디감을 살리는 초여름 담금주',
    steps: [
      {
        title: '꼭지 정리 및 물기 제거',
        description:
          '오디의 꼭지 부분을 다듬고 살살 씻은 뒤 물기를 충분히 말립니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '유리병에 오디와 설탕을 담고 30도 이상 담금주를 부어 밀봉합니다.',
        waitNote: '약 60일 숙성 후 건지기',
      },
      {
        title: '거르기',
        description:
          '60일 전후 열매를 건져내고 색과 향이 안정될 때까지 보관합니다.',
      },
    ],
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
    summary: '붉은 빛깔과 상큼한 과즙 풍미가 개운하게 살아나는 여름 담금주',
    steps: [
      {
        title: '세척 및 물기 제거',
        description:
          '자두를 깨끗이 씻은 뒤 물기를 털어내고 마른 행주나 키친타월로 닦아 말립니다.',
      },
      {
        title: '병에 담고 술 붓기',
        description:
          '소독된 유리병에 자두와 설탕을 담고 35도 이상 담금주를 부어 밀봉합니다.',
        waitNote: '약 90일 숙성 후 씨와 과육 건지기',
      },
      {
        title: '거르기',
        description:
          '90일 뒤 자두를 건져내고 맑게 가라앉혀 보관합니다.',
      },
    ],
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

const getElapsedDaysLabel = (brewDateStr: string, referenceDate: Date = new Date()): string => {
  const parts = brewDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '날짜 확인 필요';

  const brewMidnight = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  if (isNaN(brewMidnight.getTime())) return '날짜 확인 필요';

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
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [selectedRecipeFruit, setSelectedRecipeFruit] = useState<FruitInfo | null>(null);

  const [selectedFruit, setSelectedFruit] = useState<FruitInfo | null>(null);
  const [fruitDropdownOpen, setFruitDropdownOpen] = useState(false);
  const [fruitKg, setFruitKg] = useState('');
  const [liquorL, setLiquorL] = useState('');
  const [baseAbv, setBaseAbv] = useState('');
  const [sugarKg, setSugarKg] = useState('0');
  const [brewDate, setBrewDate] = useState(() => getTodayString());

  const [currentDateNow, setCurrentDateNow] = useState<Date>(() => new Date());

  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget | null>(null);
  const [calSelectedDateStr, setCalSelectedDateStr] = useState<string>(() => getTodayString());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const [tipExpanded, setTipExpanded] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [journalSectionExpanded, setJournalSectionExpanded] = useState(true);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [expandedJournalIds, setExpandedJournalIds] = useState<Record<string, boolean>>({});

  const [memoModalVisible, setMemoModalVisible] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [editingLiquorLabel, setEditingLiquorLabel] = useState('');
  const [memoDraft, setMemoDraft] = useState('');

  const lastBackPressedRef = useRef<number>(0);
  const calcScrollRef = useRef<ScrollView>(null);

  const resetToTopCalculator = () => {
    Keyboard.dismiss();
    setActiveTab('calculator');
    setSelectedRecipeFruit(null);
    setFruitDropdownOpen(false);
    setMenuOpen(false);
    setCalendarTarget(null);
    setMemoModalVisible(false);
    setSelectedFruit(null);
    setFruitKg('');
    setLiquorL('');
    setBaseAbv('');
    setSugarKg('0');
    setBrewDate(getTodayString());
    requestAnimationFrame(() => {
      calcScrollRef.current?.scrollTo({ y: 0, animated: false });
    });
  };

  useEffect(() => {
    resetToTopCalculator();

    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        resetToTopCalculator();
      } else if (nextAppState === 'active') {
        setCurrentDateNow(new Date());
        resetToTopCalculator();
      }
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
        resetToTopCalculator();
        BackHandler.exitApp();
        return true;
      }
      lastBackPressedRef.current = now;
      ToastAndroid.show('뒤로가기를 한 번 더 누르면 종료됩니다', ToastAndroid.SHORT);
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, []);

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

  const openCalendarForBrewDate = () => {
    Keyboard.dismiss();
    const base = parseDateString(brewDate);
    setCalSelectedDateStr(brewDate);
    setCalYear(base.getFullYear());
    setCalMonth(base.getMonth());
    setCalendarTarget({ mode: 'brew' });
  };

  const openCalendarForHarvestDate = (item: JournalEntry) => {
    const base = parseDateString(item.harvestDate);
    setCalSelectedDateStr(item.harvestDate);
    setCalYear(base.getFullYear());
    setCalMonth(base.getMonth());
    setCalendarTarget({
      mode: 'harvest',
      journalId: item.id,
      liquorName: item.liquorName,
    });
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

  const handleApplyPickedDate = async (pickedDateStr: string) => {
    if (!calendarTarget) return;

    if (calendarTarget.mode === 'brew') {
      setBrewDate(pickedDateStr);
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
      nextNotifId = await scheduleHarvestNotification(
        targetJournal.liquorName,
        pickedDateStr
      );
    }

    const updated = journals.map((item) =>
      item.id === targetJournal.id
        ? {
            ...item,
            harvestDate: pickedDateStr,
            notificationId: nextNotifId,
          }
        : item
    );

    setJournals(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setCalendarTarget(null);
  };

  const handleSelectFruit = (fruit: FruitInfo) => {
    Keyboard.dismiss();
    setSelectedFruit(fruit);
    setFruitKg('1.0');
    setLiquorL(fruit.recLiquorL);
    setBaseAbv(fruit.recAbv);
    setSugarKg(fruit.recSugarKg);
    setFruitDropdownOpen(false);
  };

  const handleLoadRecipeIntoCalculator = (fruit: FruitInfo) => {
    Keyboard.dismiss();
    setSelectedFruit(fruit);
    setFruitKg('1.0');
    setLiquorL(fruit.recLiquorL);
    setBaseAbv(fruit.recAbv);
    setSugarKg(fruit.recSugarKg);
    setSelectedRecipeFruit(null);
    setActiveTab('calculator');
    requestAnimationFrame(() => {
      calcScrollRef.current?.scrollTo({ y: 0, animated: false });
    });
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
      if (abv >= 35) {
        baseFlavor = selectedFruit.flavorProfile.high;
      } else if (abv < 25) {
        baseFlavor = selectedFruit.flavorProfile.low;
      }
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
    } else if (abv > 0 && abv < 25) {
      cautionList.push(
        `⚠️ 25도 미만의 낮은 담금주를 사용하면 과일 수분이 빠져나오며 도수가 급격히 낮아져 변질될 수 있습니다. 30~35도 이상 담금주를 권장합니다.`
      );
    }

    if (sKg > 0 && lL > 0 && sKg / lL > 0.4) {
      cautionList.push(
        '⚠️ 설탕량이 많아 바닥에 설탕이 가라앉아 굳을 수 있으니, 첫 1~2주 동안은 병을 가볍게 흔들어 설탕이 잘 녹도록 해주세요.'
      );
    }

    if (selectedFruit) {
      cautionList.push(`• ${selectedFruit.caution}`);
    }

    const harvestDays = selectedFruit ? selectedFruit.harvestDays : 90;
    const harvestDate = addDays(brewDate, harvestDays);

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
      harvestDays,
    };
  }, [fruitKg, liquorL, baseAbv, sugarKg, selectedFruit, brewDate]);

  const handleToggleItemAlarm = async (target: JournalEntry) => {
    const currentlyActive = target.alarmEnabled ?? Boolean(target.notificationId);

    if (currentlyActive) {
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
    Keyboard.dismiss();
    if (!selectedFruit) {
      Alert.alert('알림', '과일 종류를 먼저 선택해 주세요.');
      return;
    }
    if (!brewDate.trim()) {
      Alert.alert('알림', '담근 날짜를 선택해 주세요.');
      return;
    }

    const now = new Date();
    setCurrentDateNow(now);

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
    setCurrentDateNow(new Date());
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

  const handleSaveMemo = async () => {
    if (!editingJournalId) return;
    const updated = journals.map((item) =>
      item.id === editingJournalId ? { ...item, memo: memoDraft.trim() } : item
    );
    setJournals(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setMemoModalVisible(false);
    setEditingJournalId(null);
  };

  const fruitLabelName = selectedFruit ? selectedFruit.name : '과일 미선택';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F6F7F4" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => {
            Keyboard.dismiss();
            setCurrentDateNow(new Date());
            setJournalSectionExpanded(true);
            setMenuOpen(true);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {activeTab === 'calculator' ? '담금주 계산기' : '담금주 레시피'}
        </Text>
        <View style={{ width: 40 }} />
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
              onPress={() => {
                Keyboard.dismiss();
                setTipExpanded(!tipExpanded);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.tipToggleText}>
                💡 담금주 팁 (병 권장 · 예상 맛 · 주의점) {tipExpanded ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>

            {tipExpanded && (
              <View style={styles.tipContentBox}>
                <View style={styles.tipSection}>
                  <Text style={styles.tipSectionTitle}>🫙 담금주병 권장</Text>
                  <Text style={styles.tipSectionText}>
                    • 차지하는 총 부피: 약{' '}
                    <Text style={styles.boldText}>{calcResult.totalFillL}L</Text>
                    {'\n'}
                    <Text style={styles.volumeBreakdownText}>
                      (과일 부피 약 {calcResult.fruitActualVolume}L + 술 {liquorL || 0}L + 설탕{' '}
                      {calcResult.sugarVolume}L)
                    </Text>
                    {'\n'}• 추천 병 크기:{' '}
                    <Text style={styles.highlightText}>{calcResult.bottleRecommendation}</Text>
                  </Text>
                </View>

                <View style={[styles.tipSection, styles.tipSectionDivider]}>
                  <Text style={styles.tipSectionTitle}>
                    🥂 예상되는 맛 ({fruitLabelName} · {baseAbv || 0}도 · 설탕 {sugarKg || 0}kg)
                  </Text>
                  <Text style={styles.tipSectionText}>{calcResult.expectedTaste}</Text>
                </View>

                {calcResult.cautionText ? (
                  <View style={[styles.tipSection, styles.tipSectionDivider, styles.cautionBox]}>
                    <Text style={styles.cautionTitle}>⚠️ 담금 및 숙성 주의점</Text>
                    <Text style={styles.cautionText}>{calcResult.cautionText}</Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>과일 종류 선택 (선택 시 1kg 기준 추천 레시피 적용)</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => {
                Keyboard.dismiss();
                setFruitDropdownOpen(!fruitDropdownOpen);
              }}
              activeOpacity={0.8}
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
                  {selectedFruit
                    ? `제철·판매철: ${selectedFruit.season}`
                    : '선택 시 추천 용량·도수·설탕이 자동 입력됩니다'}
                </Text>
              </View>
              <Text style={styles.dropdownArrow}>{fruitDropdownOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {fruitDropdownOpen && (
              <View style={styles.dropdownList}>
                {FRUITS.map((fruit) => {
                  const isSelected = selectedFruit?.name === fruit.name;
                  return (
                    <TouchableOpacity
                      key={fruit.name}
                      style={[styles.dropdownItem, isSelected && styles.dropdownItemSelected]}
                      onPress={() => handleSelectFruit(fruit)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.dropdownItemText,
                            isSelected && styles.dropdownItemTextSelected,
                          ]}
                        >
                          {fruit.name}
                        </Text>
                        <Text style={styles.dropdownSeasonSub}>{fruit.season}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.dropdownItemSub}>
                          추천 {fruit.recLiquorL}L / {fruit.recAbv}도
                        </Text>
                        <Text style={styles.dropdownItemSub}>숙성 {fruit.harvestDays}일</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.inputLabel}>과일 무게 (kg)</Text>
            <View style={styles.inputWithUnit}>
              <TextInput
                style={styles.textInput}
                keyboardType="decimal-pad"
                value={fruitKg}
                onChangeText={setFruitKg}
                placeholder=""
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
                placeholder=""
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
                placeholder=""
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
                placeholder="0"
              />
              <Text style={styles.unitText}>kg</Text>
            </View>

            <Text style={styles.inputLabel}>담근 날짜</Text>
            <View style={styles.dateRow}>
              <TouchableOpacity
                style={[styles.dateInput, styles.dateDisplayBtn]}
                onPress={openCalendarForBrewDate}
                activeOpacity={0.8}
              >
                <Text style={styles.dateDisplayText}>{brewDate}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calendarBtn}
                onPress={openCalendarForBrewDate}
                activeOpacity={0.8}
              >
                <Text style={styles.calendarBtnText}>📅 달력</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.todayBtn}
                onPress={() => {
                  Keyboard.dismiss();
                  setBrewDate(getTodayString());
                }}
              >
                <Text style={styles.todayBtnText}>오늘</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.harvestBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.harvestLabel}>
                  추천 과일 건지는 날 ({fruitLabelName} · {calcResult.harvestDays}일 뒤)
                </Text>
                <Text style={styles.harvestSubNote}>
                  🔔 일지 기록 시 당일 오전 9시 상단바 알림
                </Text>
              </View>
              <Text style={styles.harvestDateText}>{calcResult.harvestDate}</Text>
            </View>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSaveJournal}
              activeOpacity={0.85}
            >
              <Text style={styles.saveButtonText}>나의 숙성일지 기록하기</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.recipeContentContainer}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.recipeIntroText}>
            과일 종류 선택에 있는 13종 전체 레시피입니다. 카드를 누르면 만드는 법이 나옵니다.
          </Text>

          <View style={styles.recipeGrid}>
            {FRUITS.map((fruit) => (
              <TouchableOpacity
                key={fruit.name}
                style={styles.recipeCard}
                onPress={() => {
                  Keyboard.dismiss();
                  setSelectedRecipeFruit(fruit);
                }}
                activeOpacity={0.82}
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
                <Text style={styles.recipeCardSpec}>
                  과일 1kg · 술 {fruit.recLiquorL}L ({fruit.recAbv}도)
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      <View style={styles.bottomNavBar}>
        <TouchableOpacity
          style={[styles.bottomNavItem, activeTab === 'calculator' && styles.bottomNavItemActive]}
          onPress={() => {
            Keyboard.dismiss();
            setActiveTab('calculator');
            requestAnimationFrame(() => {
              calcScrollRef.current?.scrollTo({ y: 0, animated: false });
            });
          }}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.bottomNavIcon,
              activeTab === 'calculator' && styles.bottomNavTextActive,
            ]}
          >
            🧮
          </Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'calculator' && styles.bottomNavTextActive,
            ]}
          >
            계산기
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.bottomNavItem, activeTab === 'recipes' && styles.bottomNavItemActive]}
          onPress={() => {
            Keyboard.dismiss();
            setActiveTab('recipes');
          }}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.bottomNavIcon,
              activeTab === 'recipes' && styles.bottomNavTextActive,
            ]}
          >
            📖
          </Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'recipes' && styles.bottomNavTextActive,
            ]}
          >
            레시피
          </Text>
        </TouchableOpacity>
      </View>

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
                      제철·판매철: {selectedRecipeFruit.season}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedRecipeFruit(null)}
                    style={styles.recipeCloseBtn}
                  >
                    <Text style={styles.recipeCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.recipeDetailBody}>
                  <ScrollView
                    style={styles.recipeDetailScroll}
                    contentContainerStyle={styles.recipeDetailScrollContent}
                    showsVerticalScrollIndicator={true}
                    nestedScrollEnabled={true}
                  >
                    <Image
                      source={FRUIT_IMAGES[selectedRecipeFruit.name]}
                      style={styles.recipeDetailHeroImage}
                      resizeMode="cover"
                    />

                    <Text style={styles.recipeSummaryText}>{selectedRecipeFruit.summary}</Text>

                    <View style={styles.recipeSpecBanner}>
                      <Text style={styles.recipeSpecBannerText}>
                        • 기본 비율: 과일 1.0kg / 술 {selectedRecipeFruit.recLiquorL}L (
                        {selectedRecipeFruit.recAbv}도) / 설탕 {selectedRecipeFruit.recSugarKg}kg
                      </Text>
                      <Text style={styles.recipeSpecBannerText}>
                        • 권장 숙성 기간: {selectedRecipeFruit.harvestDays}일
                      </Text>
                    </View>

                    <Text style={styles.recipeStepsHeading}>만드는 법</Text>

                    {selectedRecipeFruit.steps.map((step, idx) => (
                      <View
                        key={`${selectedRecipeFruit.name}-step-${idx}`}
                        style={styles.stepItemCard}
                      >
                        <View style={styles.stepHeaderRow}>
                          <View style={styles.stepBadge}>
                            <Text style={styles.stepBadgeText}>{idx + 1}</Text>
                          </View>
                          <Text style={styles.stepTitle}>{step.title}</Text>
                        </View>
                        <Text style={styles.stepDesc}>{step.description}</Text>
                        {step.waitNote ? (
                          <Text style={styles.stepWaitNote}>⏱ {step.waitNote}</Text>
                        ) : null}
                      </View>
                    ))}

                    <View style={styles.recipeCautionBox}>
                      <Text style={styles.recipeCautionTitle}>주의점</Text>
                      <Text style={styles.recipeCautionText}>{selectedRecipeFruit.caution}</Text>
                    </View>
                  </ScrollView>
                </View>

                <View style={styles.recipeDetailFooter}>
                  <TouchableOpacity
                    style={styles.recipeUseCalcBtn}
                    onPress={() => handleLoadRecipeIntoCalculator(selectedRecipeFruit)}
                  >
                    <Text style={styles.recipeUseCalcText}>이 레시피로 계산기 열기</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.recipeDoneBtn}
                    onPress={() => setSelectedRecipeFruit(null)}
                  >
                    <Text style={styles.recipeDoneText}>닫기</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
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
            <Text style={styles.calendarSubCaption}>
              {calendarTarget?.mode === 'harvest'
                ? `${calendarTarget.liquorName} · 과일 건지는 날 변경`
                : '담근 날짜 선택'}
            </Text>

            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={handlePrevMonth} style={styles.calNavBtn}>
                <Text style={styles.calNavText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.calHeaderTitle}>
                {calYear}년 {calMonth + 1}월
              </Text>
              <TouchableOpacity onPress={handleNextMonth} style={styles.calNavBtn}>
                <Text style={styles.calNavText}>▶</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.weekRow}>
              {['일', '월', '화', '수', '목', '금', '토'].map((w, idx) => (
                <Text
                  key={w}
                  style={[
                    styles.weekDayText,
                    idx === 0 && { color: '#C53030' },
                    idx === 6 && { color: '#2B6CB0' },
                  ]}
                >
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarDays.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }
                const cellDateStr = formatDate(new Date(calYear, calMonth, day));
                const isSelected = cellDateStr === calSelectedDateStr;
                const isToday = cellDateStr === getTodayString();

                return (
                  <TouchableOpacity
                    key={`day-${day}`}
                    style={[
                      styles.dayCell,
                      isToday && styles.dayCellToday,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => handleApplyPickedDate(cellDateStr)}
                  >
                    <Text
                      style={[
                        styles.dayCellText,
                        index % 7 === 0 && { color: '#C53030' },
                        index % 7 === 6 && { color: '#2B6CB0' },
                        isSelected && styles.dayCellTextSelected,
                      ]}
                    >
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
              <TouchableOpacity
                style={styles.calCloseBtn}
                onPress={() => setCalendarTarget(null)}
              >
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
              numberOfLines={4}
              value={memoDraft}
              onChangeText={setMemoDraft}
              placeholder="예: 하루 1회 병 뒤집기, 1주 뒤 10% 당침 즙 분리 예정 등"
              textAlignVertical="top"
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
        onRequestClose={() => setMenuOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <View style={styles.drawerContainer}>
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>메뉴</Text>
              <TouchableOpacity onPress={() => setMenuOpen(false)}>
                <Text style={styles.drawerClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.drawerSectionHeader}
              onPress={() => setJournalSectionExpanded((prev) => !prev)}
              activeOpacity={0.7}
            >
              <View style={styles.drawerSectionLeft}>
                <Text style={styles.drawerSectionTitle}>
                  📔 내 담금주 숙성일지 ({journals.length})
                </Text>
                <Text style={styles.sortOrderHint}>담근 날짜순 (최신이 맨 아래)</Text>
              </View>
              <Text style={styles.sectionPlusMinusIcon}>
                {journalSectionExpanded ? '−' : '+'}
              </Text>
            </TouchableOpacity>

            {journalSectionExpanded && (
              <View style={styles.journalListWrapper}>
                <ScrollView
                  style={styles.journalList}
                  contentContainerStyle={styles.journalListContent}
                  showsVerticalScrollIndicator={true}
                  nestedScrollEnabled={true}
                  keyboardShouldPersistTaps="handled"
                  bounces={true}
                >
                  {journals.length === 0 ? (
                    <Text style={styles.emptyJournalText}>
                      아직 저장된 숙성일지가 없습니다.{'\n'}메인 화면에서 기록을 저장해 보세요.
                    </Text>
                  ) : (
                    journals.map((item) => {
                      const isExpanded = !!expandedJournalIds[item.id];
                      const sugarVal = item.sugarKg ?? '0';
                      const isItemAlarmOn = item.alarmEnabled ?? Boolean(item.notificationId);
                      const elapsedLabel = getElapsedDaysLabel(item.brewDate, currentDateNow);

                      return (
                        <View key={item.id} style={styles.journalCard}>
                          <TouchableOpacity
                            style={styles.journalSummaryRow}
                            onPress={() => toggleJournalItem(item.id)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.journalSummaryText}>
                              {item.liquorName} - {item.brewDate}
                            </Text>
                            <Text style={styles.plusMinusIcon}>{isExpanded ? '−' : '+'}</Text>
                          </TouchableOpacity>

                          {isExpanded && (
                            <View style={styles.journalDetailBox}>
                              <Text style={styles.journalDetailLine}>
                                • 담근 날짜: <Text style={styles.boldText}>{item.brewDate}</Text>
                              </Text>
                              <Text style={styles.journalDetailLine}>
                                • 담금 도수: <Text style={styles.boldText}>{item.baseAbv}%</Text>
                              </Text>
                              <Text style={styles.journalDetailLine}>
                                • 예상 도수:{' '}
                                <Text style={styles.boldText}>{item.expectedAbv}%</Text>
                              </Text>

                              <View style={styles.harvestLineRow}>
                                <Text style={styles.journalDetailLine}>
                                  • 과일 건지는 날:{' '}
                                  <Text style={styles.highlightText}>{item.harvestDate}</Text>
                                </Text>
                                <TouchableOpacity
                                  style={styles.inlineCalendarBtn}
                                  onPress={() => openCalendarForHarvestDate(item)}
                                  activeOpacity={0.7}
                                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                                >
                                  <Text style={styles.inlineCalendarIcon}>📅</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={styles.bellToggleBtn}
                                  onPress={() => handleToggleItemAlarm(item)}
                                  activeOpacity={0.7}
                                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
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
                                • 숙성 경과:{' '}
                                <Text style={styles.elapsedDaysValue}>{elapsedLabel}</Text>
                              </Text>

                              <Text style={styles.journalDetailSub}>
                                (과일 {item.fruitKg}kg / 술 {item.liquorL}L / 설탕 {sugarVal}kg /
                                예상량 {item.expectedVolume}L)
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
                                  onPress={() => handleOpenMemoModal(item)}
                                  activeOpacity={0.75}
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
                            </View>
                          )}
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={styles.drawerBackdrop}
            activeOpacity={1}
            onPress={() => setMenuOpen(false)}
          />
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
  menuButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuIcon: {
    fontSize: 24,
    color: '#2C3E2D',
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#2C3E2D',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 28,
  },
  recipeContentContainer: {
    padding: 16,
    paddingBottom: 28,
  },
  recipeIntroText: {
    fontSize: 13.5,
    color: '#4F5E50',
    marginBottom: 14,
    lineHeight: 20,
  },
  recipeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  recipeCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E7DC',
  },
  recipeIllustrationBox: {
    height: 112,
    borderRadius: 12,
    backgroundColor: '#FFF8EC',
    borderWidth: 1,
    borderColor: '#F3E3C6',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  recipeCardImage: {
    width: '100%',
    height: '100%',
  },
  recipeCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#222222',
  },
  recipeCardSeason: {
    fontSize: 12,
    color: '#2E5A36',
    marginTop: 2,
    fontWeight: '600',
  },
  recipeCardSpec: {
    fontSize: 11.5,
    color: '#666666',
    marginTop: 4,
  },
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
  bottomNavItemActive: {
    backgroundColor: '#EAF3EC',
  },
  bottomNavIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  bottomNavLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  bottomNavTextActive: {
    color: '#2E5A36',
    fontWeight: '800',
  },
  recipeDetailCard: {
    width: '100%',
    maxWidth: 390,
    height: SCREEN_HEIGHT * 0.84,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    elevation: 7,
    justifyContent: 'space-between',
  },
  recipeDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  recipeDetailTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#222222',
  },
  recipeDetailSeason: {
    fontSize: 13,
    color: '#2E5A36',
    fontWeight: '600',
    marginTop: 3,
  },
  recipeCloseBtn: {
    padding: 4,
  },
  recipeCloseText: {
    fontSize: 20,
    color: '#666666',
    fontWeight: '700',
  },
  recipeDetailBody: {
    flex: 1,
    marginTop: 10,
  },
  recipeDetailScroll: {
    flex: 1,
  },
  recipeDetailScrollContent: {
    paddingBottom: 12,
  },
  recipeDetailHeroImage: {
    width: '100%',
    height: 175,
    borderRadius: 14,
    marginBottom: 12,
    backgroundColor: '#FFF8EC',
  },
  recipeSummaryText: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
    marginBottom: 10,
  },
  recipeSpecBanner: {
    backgroundColor: '#F4F8F5',
    borderRadius: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: '#D6E5D9',
    marginBottom: 14,
    gap: 3,
  },
  recipeSpecBannerText: {
    fontSize: 13,
    color: '#243B28',
    fontWeight: '600',
  },
  recipeStepsHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2E5A36',
    marginBottom: 10,
  },
  stepItemCard: {
    backgroundColor: '#FAFBF9',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E8E0',
    marginBottom: 10,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2E5A36',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  stepDesc: {
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 20,
  },
  stepWaitNote: {
    marginTop: 6,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#C05621',
  },
  recipeCautionBox: {
    marginTop: 4,
    marginBottom: 8,
    backgroundColor: '#FFF8F6',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5D0C5',
  },
  recipeCautionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#B91C1C',
    marginBottom: 4,
  },
  recipeCautionText: {
    fontSize: 13,
    color: '#4A2525',
    lineHeight: 19,
  },
  recipeDetailFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5E8E0',
    backgroundColor: '#FFFFFF',
  },
  recipeUseCalcBtn: {
    flex: 1.5,
    backgroundColor: '#2E5A36',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  recipeUseCalcText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
  },
  recipeDoneBtn: {
    flex: 1,
    backgroundColor: '#EEEEEE',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  recipeDoneText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13.5,
  },
  resultCard: {
    backgroundColor: '#2E5A36',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    elevation: 3,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultBox: {
    flex: 1,
    alignItems: 'center',
  },
  resultDivider: {
    width: 1,
    height: 44,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  resultLabel: {
    color: '#D4E6D8',
    fontSize: 13,
    marginBottom: 4,
  },
  resultValue: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
  },
  tipToggleBtn: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
    alignItems: 'center',
  },
  tipToggleText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  tipContentBox: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
  },
  tipSection: {},
  tipSectionDivider: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#ECEFE8',
  },
  tipSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2E5A36',
    marginBottom: 4,
  },
  tipSectionText: {
    fontSize: 13.5,
    color: '#333333',
    lineHeight: 20,
  },
  volumeBreakdownText: {
    fontSize: 12,
    color: '#666666',
  },
  cautionBox: {
    backgroundColor: '#FFF8F6',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F5D0C5',
  },
  cautionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B91C1C',
    marginBottom: 4,
  },
  cautionText: {
    fontSize: 13,
    color: '#4A2525',
    lineHeight: 19,
  },
  boldText: {
    fontWeight: '700',
    color: '#1E2A20',
  },
  highlightText: {
    fontWeight: '700',
    color: '#C05621',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5E8E0',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374138',
    marginTop: 14,
    marginBottom: 6,
  },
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
  dropdownButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222222',
  },
  placeholderDropdownText: {
    color: '#7A867B',
    fontWeight: '600',
  },
  selectedSeasonText: {
    fontSize: 12.5,
    color: '#2E5A36',
    marginTop: 2,
    fontWeight: '500',
  },
  dropdownArrow: {
    fontSize: 13,
    color: '#555555',
  },
  dropdownList: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2EC',
  },
  dropdownItemSelected: {
    backgroundColor: '#EAF3EC',
  },
  dropdownItemText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222222',
  },
  dropdownItemTextSelected: {
    fontWeight: '700',
    color: '#2E5A36',
  },
  dropdownSeasonSub: {
    fontSize: 11.5,
    color: '#5C6F5E',
    marginTop: 2,
  },
  dropdownItemSub: {
    fontSize: 11.5,
    color: '#777777',
  },
  inputWithUnit: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 14,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 11,
    color: '#222222',
  },
  unitText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#5A6B5C',
    marginLeft: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateDisplayBtn: {
    justifyContent: 'center',
  },
  dateDisplayText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222222',
  },
  calendarBtn: {
    backgroundColor: '#2E5A36',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
  },
  calendarBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  todayBtn: {
    backgroundColor: '#E6EFE8',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
  },
  todayBtnText: {
    color: '#2E5A36',
    fontWeight: '700',
    fontSize: 14,
  },
  harvestBox: {
    marginTop: 16,
    backgroundColor: '#FFF8F0',
    borderWidth: 1,
    borderColor: '#F5D6B8',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  harvestLabel: {
    fontSize: 13,
    color: '#7C4A1E',
    fontWeight: '700',
  },
  harvestSubNote: {
    fontSize: 11.5,
    color: '#9C6635',
    marginTop: 3,
  },
  harvestDateText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#C05621',
    marginLeft: 8,
  },
  saveButton: {
    marginTop: 20,
    backgroundColor: '#2E5A36',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalCenterOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calendarModalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    elevation: 6,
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
    marginBottom: 14,
  },
  calNavBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F0F4EE',
  },
  calNavText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2E5A36',
  },
  calHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#222222',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#555555',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: '#2E5A36',
  },
  dayCellSelected: {
    backgroundColor: '#2E5A36',
  },
  dayCellText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#222222',
  },
  dayCellTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  calendarFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 10,
  },
  calTodaySelectBtn: {
    flex: 1,
    backgroundColor: '#E6EFE8',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  calTodaySelectText: {
    color: '#2E5A36',
    fontWeight: '700',
    fontSize: 14,
  },
  calCloseBtn: {
    flex: 1,
    backgroundColor: '#EEEEEE',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  calCloseText: {
    color: '#444444',
    fontWeight: '700',
    fontSize: 14,
  },
  memoModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    elevation: 6,
  },
  memoModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2C3E2D',
  },
  memoModalSub: {
    fontSize: 13,
    color: '#666666',
    marginTop: 3,
    marginBottom: 12,
  },
  memoInput: {
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FAFBF9',
    padding: 12,
    fontSize: 14.5,
    color: '#222222',
    minHeight: 105,
  },
  memoModalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  memoCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#EEEEEE',
  },
  memoCancelText: {
    color: '#444444',
    fontWeight: '700',
    fontSize: 14,
  },
  memoSaveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: '#2E5A36',
  },
  memoSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  drawerContainer: {
    width: '86%',
    maxWidth: 360,
    flex: 1,
    maxHeight: SCREEN_HEIGHT,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 20) + 8 : 44,
    paddingHorizontal: 14,
  },
  drawerBackdrop: {
    flex: 1,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  drawerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2C3E2D',
  },
  drawerClose: {
    fontSize: 22,
    color: '#555555',
    padding: 4,
  },
  drawerSectionHeader: {
    marginTop: 8,
    marginBottom: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F2F6F3',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  drawerSectionLeft: {
    flex: 1,
  },
  drawerSectionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#2E5A36',
  },
  sortOrderHint: {
    fontSize: 10,
    color: '#777777',
    marginTop: 1,
  },
  sectionPlusMinusIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2E5A36',
    paddingHorizontal: 6,
  },
  journalListWrapper: {
    flex: 1,
  },
  journalList: {
    flex: 1,
  },
  journalListContent: {
    paddingBottom: 36,
  },
  emptyJournalText: {
    marginTop: 24,
    textAlign: 'center',
    color: '#888888',
    fontSize: 14,
    lineHeight: 21,
  },
  journalCard: {
    borderWidth: 1,
    borderColor: '#DCE3D7',
    borderRadius: 7,
    marginBottom: 3,
    backgroundColor: '#FAFBF9',
    overflow: 'hidden',
  },
  journalSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  journalSummaryText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#222222',
  },
  plusMinusIcon: {
    fontSize: 17,
    fontWeight: '800',
    color: '#2E5A36',
    paddingLeft: 8,
  },
  journalDetailBox: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E6ECE2',
    backgroundColor: '#FFFFFF',
  },
  journalDetailLine: {
    fontSize: 13,
    color: '#333333',
    marginBottom: 3,
  },
  harvestLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  inlineCalendarBtn: {
    marginBottom: 3,
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  inlineCalendarIcon: {
    fontSize: 14,
  },
  bellToggleBtn: {
    marginBottom: 3,
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  bellIcon: {
    fontSize: 15,
  },
  bellActive: {
    opacity: 1,
    color: '#EAB308',
  },
  bellInactive: {
    opacity: 0.45,
    color: '#9CA3AF',
  },
  elapsedDaysLine: {
    fontSize: 13,
    color: '#2E5A36',
    marginBottom: 3,
    fontWeight: '600',
  },
  elapsedDaysValue: {
    fontWeight: '800',
    color: '#2E5A36',
  },
  journalDetailSub: {
    fontSize: 11.5,
    color: '#666666',
    marginTop: 3,
    lineHeight: 16,
  },
  memoSavedBox: {
    marginTop: 6,
    padding: 8,
    borderRadius: 7,
    backgroundColor: '#F7F9F4',
    borderWidth: 1,
    borderColor: '#E2E8DD',
  },
  memoSavedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2E5A36',
    marginBottom: 2,
  },
  memoSavedText: {
    fontSize: 12.5,
    color: '#2B2B2B',
    lineHeight: 17,
  },
  journalActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  memoIconBtn: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 6,
    backgroundColor: '#E6EFE8',
  },
  memoIconBtnText: {
    color: '#2E5A36',
    fontSize: 11.5,
    fontWeight: '700',
  },
  deleteBtn: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  deleteBtnText: {
    color: '#B91C1C',
    fontSize: 11.5,
    fontWeight: '600',
  },
});
