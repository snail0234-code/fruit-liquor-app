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
  Image,
  ImageSourcePropType,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

interface RecipeStep {
  title: string;
  detail: string;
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
  caution: string;
  flavorProfile: {
    high: string;
    medium: string;
    low: string;
  };
  steps: RecipeStep[];
}

interface JournalEntry {
  id: string;
  liquorName: string;
  fruitName: string;
  brewDate: string;
  harvestDate: string;
  harvestDays?: number;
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

type CalendarTarget =
  | { mode: 'brewDate' }
  | { mode: 'journalHarvestDate'; journalId: string; liquorName: string };

const STORAGE_KEY = '@fruit_liquor_journal_v2';
const LEGACY_KEYS = ['@fruit_liquor_journal_v1', '@fruit_liquor_journal'];

/**
 * 생성된 일러스트 이미지를 프로젝트 내 경로(예: ./assets/fruits/...)에 저장한 뒤
 * 아래 require(...) 주석을 해제하여 연결하세요.
 */
const FRUIT_IMAGES: Record<string, ImageSourcePropType | undefined> = {
  개복숭아: undefined,
  건대추: undefined, // require('./assets/fruits/dried_jujube.png')
  금귤: undefined,
  대추: undefined,
  돌배: undefined, // require('./assets/fruits/wild_pear.png')
  매실: undefined, // require('./assets/fruits/green_plum.png')
  모과: undefined,
  무화과: undefined,
  복분자: undefined,
  비파: undefined,
  살구: undefined, // require('./assets/fruits/apricot.png')
  오디: undefined,
  자두: undefined,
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
    caution:
      '표면의 잔털을 베이킹소다나 굵은소금으로 깨끗이 씻어 물기를 완전히 말린 뒤 담그세요. 씨앗 속 아미그달린 성분이 과도하게 우러나지 않도록 90~100일 뒤에는 반드시 열매를 건져내야 합니다.',
    flavorProfile: {
      high: '야생 복숭아 특유의 화사하고 짙은 꽃향기가 고도수 알코올에 선명하게 우러나며 깔끔하게 떨어집니다.',
      medium: '새콤달콤한 과육의 산미와 은은한 복숭아 향이 조화롭게 어우러집니다.',
      low: '부드럽고 가벼운 과실주 느낌으로 식전주로 즐기기 좋습니다.',
    },
    steps: [
      {
        title: '1단계 · 잔털 세척 및 물기 제거',
        detail: '개복숭아 표면의 잔털을 부드럽게 씻어낸 뒤 체반에 받쳐 물기가 완전히 마를 때까지 건조합니다.',
      },
      {
        title: '2단계 · 병입 및 주정 투입',
        detail: '소독·건조된 유리병에 개복숭아와 설정한 분량의 설탕(선택), 담금주를 붓고 밀봉합니다.',
      },
      {
        title: '3단계 · 과실 건짐 및 후숙',
        detail: '약 90일 전후로 과실을 건져낸 뒤 맑은 술만 서늘한 곳에서 추가 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 먼지 정리 및 건조',
        detail: '건대추 주름 사이 이물질을 정리한 뒤 수분이 남지 않도록 충분히 말립니다.',
      },
      {
        title: '2단계 · 여유 병에 담금',
        detail: '건대추는 부피와 흡수량이 크므로 여유 공간이 있는 유리병에 담고 담금주를 붓습니다.',
      },
      {
        title: '3단계 · 일 1회 가벼운 뒤집기 및 숙성',
        detail: '하루 한 번 병을 가볍게 뒤집으며 향과 단맛을 고르게 우러나게 한 뒤 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 껍질 세척 및 건조',
        detail: '금귤 껍질을 깨끗이 씻어 물기를 완전히 제거합니다.',
      },
      {
        title: '2단계 · 구멍 내기 또는 반 자르기',
        detail: '향 추출을 위해 이쑤시개로 구멍을 내거나 반으로 갈라 유리병에 담습니다.',
      },
      {
        title: '3단계 · 침출 및 건짐',
        detail: '담금주를 붓고 숙성한 뒤 90일 전후로 과실을 건져내 깔끔한 맛을 유지합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 무른 과실 선별 및 건조',
        detail: '흠집이 없는 생대추를 골라 씻은 뒤 물기를 완전히 말립니다.',
      },
      {
        title: '2단계 · 칼집·포크 손질 후 병입',
        detail: '표면에 살짝 칼집이나 자국을 낸 뒤 유리병에 담고 담금주를 붓습니다.',
      },
      {
        title: '3단계 · 침출 숙성',
        detail: '서늘한 곳에서 숙성하며 과실 상태를 주기적으로 확인합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 세척 및 씨방 손질',
        detail: '돌배를 깨끗이 씻어 물기를 말리고, 필요 시 씨방(심지)을 제거하거나 슬라이스합니다.',
      },
      {
        title: '2단계 · 담금주 붓기',
        detail: '유리병에 돌배를 담고 고도수 담금주를 부어 잠기게 합니다.',
      },
      {
        title: '3단계 · 여과 및 숙성·소분',
        detail: '숙성 후 맑은 액 위주로 걸러내고 보관용 병이나 바이알에 소분합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 꼭지 제거 및 완전 건조',
        detail: '이쑤시개로 꼭지를 떼어낸 뒤 씻어서 물기를 완전히 말립니다.',
      },
      {
        title: '2단계 · 담금주·설탕 투입',
        detail: '유리병에 매실과 설탕(선택), 담금주를 넣고 밀봉합니다.',
      },
      {
        title: '3단계 · 90일 전후 과실 건짐',
        detail: '씨앗 성분이 과도해지지 않도록 약 90일째 매실을 건져낸 뒤 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 껍질째 세척 및 건조',
        detail: '향 성분이 있는 껍질을 유지한 채 씻어 물기를 말립니다.',
      },
      {
        title: '2단계 · 씨 제거 및 얇게 썰기',
        detail: '씨앗을 제거하고 얇게 편 썰어 유리병에 담습니다.',
      },
      {
        title: '3단계 · 침출 및 과편 건짐',
        detail: '담금주를 붓고 숙성한 뒤 모과 조각을 건져내고 장기 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 가벼운 닦기와 손질',
        detail: '과육이 무너지지 않게 살살 닦고 꼭지를 다듬어 반으로 가릅니다.',
      },
      {
        title: '2단계 · 침출 시작',
        detail: '유리병에 담고 담금주를 부어 서늘한 곳에 둡니다.',
      },
      {
        title: '3단계 · 조기 건짐 및 여과',
        detail: '약 60일 전후로 과육을 건져내고 고운 망이나 필터로 걸러 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 신속한 세척 및 물기 빼기',
        detail: '열매가 으깨지지 않게 빠르게 헹군 뒤 물기를 털어냅니다.',
      },
      {
        title: '2단계 · 주정 투입',
        detail: '유리병에 담고 담금주를 붓습니다.',
      },
      {
        title: '3단계 · 건짐 및 이중 여과',
        detail: '약 60일 전후 열매를 건져내고 미세 입자를 걸러낸 뒤 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 솜털 세척 및 건조',
        detail: '표면 솜털을 부드럽게 씻어내고 물기를 완전히 말립니다.',
      },
      {
        title: '2단계 · 병입 및 침출',
        detail: '유리병에 비파를 담고 담금주를 붓습니다.',
      },
      {
        title: '3단계 · 120일 전후 건짐',
        detail: '씨앗 성분이 과도해지기 전 건져내고 맑게 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 단단한 과실 선별 및 건조',
        detail: '무르지 않은 살구를 골라 씻은 뒤 물기를 완전히 제거합니다.',
      },
      {
        title: '2단계 · 침출 시작',
        detail: '유리병에 담고 담금주를 붓습니다.',
      },
      {
        title: '3단계 · 과육 건짐 및 숙성',
        detail: '약 90일 무렵 과실을 건져내 탁해짐을 막고 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 꼭지 정리 및 물기 제거',
        detail: '오디 꼭지를 정리하고 가볍게 씻어 물기를 말립니다.',
      },
      {
        title: '2단계 · 주정 투입',
        detail: '유리병에 담고 담금주를 부어 밀봉합니다.',
      },
      {
        title: '3단계 · 건짐 및 여과',
        detail: '약 60일 전후 열매를 건져내고 거른 뒤 숙성합니다.',
      },
    ],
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
    steps: [
      {
        title: '1단계 · 세척 및 완전 건조',
        detail: '자두를 깨끗이 씻어 표면에 물기가 남지 않도록 말립니다.',
      },
      {
        title: '2단계 · 침출 시작',
        detail: '유리병에 자두와 설정한 재료를 넣고 담금주를 붓습니다.',
      },
      {
        title: '3단계 · 90일 뒤 건짐 및 숙성',
        detail: '약 90일 뒤 씨와 과육을 건져내고 맑은 액을 숙성합니다.',
      },
    ],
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

const diffCalendarDays = (startDateStr: string, endDateStr: string): number | null => {
  const sParts = startDateStr.split('-').map(Number);
  const eParts = endDateStr.split('-').map(Number);
  if (
    sParts.length !== 3 ||
    eParts.length !== 3 ||
    sParts.some(isNaN) ||
    eParts.some(isNaN)
  ) {
    return null;
  }
  const sDate = new Date(sParts[0], sParts[1] - 1, sParts[2], 0, 0, 0, 0);
  const eDate = new Date(eParts[0], eParts[1] - 1, eParts[2], 0, 0, 0, 0);
  if (isNaN(sDate.getTime()) || isNaN(eDate.getTime())) return null;
  return Math.floor((eDate.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24));
};

const getElapsedDays = (brewDateStr: string, referenceDate: Date = new Date()): number | null => {
  return diffCalendarDays(brewDateStr, formatDate(referenceDate));
};

const getElapsedDaysLabel = (brewDateStr: string, referenceDate: Date = new Date()): string => {
  const diffDays = getElapsedDays(brewDateStr, referenceDate);
  if (diffDays === null) return '날짜 확인 필요';
  if (diffDays === 0) return '오늘 담금 (0일째)';
  if (diffDays > 0) return `담근 지 ${diffDays}일째`;
  return `담금 예정일 ${Math.abs(diffDays)}일 전`;
};

const getHarvestProgressText = (item: JournalEntry, referenceDate: Date): string | null => {
  const elapsed = getElapsedDays(item.brewDate, referenceDate);
  if (elapsed === null) return null;

  const spanDays = diffCalendarDays(item.brewDate, item.harvestDate);
  const fruitMatch = FRUITS.find(
    (f) => f.name === item.fruitName || f.liquorName === item.liquorName
  );
  const totalDays =
    spanDays && spanDays > 0 ? spanDays : item.harvestDays ?? fruitMatch?.harvestDays;

  if (!totalDays || totalDays <= 0) return null;

  const pct = Math.max(0, Math.min(100, Math.round((Math.max(0, elapsed) / totalDays) * 100)));
  const remaining = totalDays - elapsed;

  if (remaining > 0) {
    return `건지는 날까지 D-${remaining} (${pct}% 진행)`;
  }
  if (remaining === 0) {
    return `오늘이 과일 건지는 날! (100%)`;
  }
  return `건짐 권장일 ${Math.abs(remaining)}일 경과 (100%)`;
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

  const [currentDateNow, setCurrentDateNow] = useState<Date>(() => new Date());

  const [recipeModalOpen, setRecipeModalOpen] = useState(false);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget>({ mode: 'brewDate' });
  const [calendarSelectedDateStr, setCalendarSelectedDateStr] = useState<string>(getTodayString());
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

  const openCalendarForTarget = (target: CalendarTarget, currentDateStr: string) => {
    const base = parseDateString(currentDateStr);
    setCalendarTarget(target);
    setCalendarSelectedDateStr(currentDateStr);
    setCalYear(base.getFullYear());
    setCalMonth(base.getMonth());
    setCalendarOpen(true);
  };

  const openBrewDateCalendar = () => {
    openCalendarForTarget({ mode: 'brewDate' }, brewDate);
  };

  const openJournalHarvestCalendar = (item: JournalEntry) => {
    openCalendarForTarget(
      {
        mode: 'journalHarvestDate',
        journalId: item.id,
        liquorName: item.liquorName,
      },
      item.harvestDate
    );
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

  const applyPickedDate = async (pickedDateStr: string) => {
    if (calendarTarget.mode === 'brewDate') {
      setBrewDate(pickedDateStr);
      setCalendarOpen(false);
      return;
    }

    const { journalId, liquorName } = calendarTarget;
    const targetItem = journals.find((j) => j.id === journalId);
    if (!targetItem) {
      setCalendarOpen(false);
      return;
    }

    if (targetItem.notificationId) {
      try {
        await Notifications.cancelScheduledNotificationAsync(targetItem.notificationId);
      } catch (e) {}
    }

    const isAlarmOn = targetItem.alarmEnabled ?? Boolean(targetItem.notificationId);
    let nextNotifId: string | undefined;
    if (isAlarmOn) {
      nextNotifId = await scheduleHarvestNotification(liquorName, pickedDateStr);
    }

    const updatedSpan = diffCalendarDays(targetItem.brewDate, pickedDateStr);

    const updated = journals.map((item) =>
      item.id === journalId
        ? {
            ...item,
            harvestDate: pickedDateStr,
            harvestDays:
              updatedSpan && updatedSpan > 0 ? updatedSpan : item.harvestDays,
            notificationId: nextNotifId,
          }
        : item
    );

    setJournals(updated);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setCurrentDateNow(new Date());
    setCalendarOpen(false);
  };

  const handleSelectCalendarDay = async (day: number) => {
    const picked = formatDate(new Date(calYear, calMonth, day));
    await applyPickedDate(picked);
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
      harvestDays: selectedFruit.harvestDays,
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

  const calendarModalTitle =
    calendarTarget.mode === 'brewDate'
      ? '담근 날짜 선택'
      : `${calendarTarget.liquorName} 건지는 날 설정`;

  const activeFruitImage = FRUIT_IMAGES[selectedFruit.name];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F6F7F4" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => {
            setCurrentDateNow(new Date());
            setMenuOpen(true);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>담금주 계산기</Text>
        <TouchableOpacity
          style={styles.recipeHeaderBtn}
          onPress={() => setRecipeModalOpen(true)}
          activeOpacity={0.75}
        >
          <Text style={styles.recipeHeaderBtnText}>레시피</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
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
              <View style={styles.tipSection}>
                <Text style={styles.tipSectionTitle}>🫙 담금주병 권장</Text>
                <Text style={styles.tipSectionText}>
                  • 차지하는 총 부피: 약 <Text style={styles.boldText}>{calcResult.totalFillL}L</Text>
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
                  🥂 예상되는 맛 ({selectedFruit.name} · {baseAbv || 0}도 · 설탕 {sugarKg || 0}kg)
                </Text>
                <Text style={styles.tipSectionText}>{calcResult.expectedTaste}</Text>
              </View>

              <View style={[styles.tipSection, styles.tipSectionDivider, styles.cautionBox]}>
                <Text style={styles.cautionTitle}>⚠️ 담금 및 숙성 주의점</Text>
                <Text style={styles.cautionText}>{calcResult.cautionText}</Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.formCard}>
          <View style={styles.fruitHeaderRow}>
            <Text style={styles.inputLabelNoMargin}>
              과일 종류 선택 (1kg 기준 추천 레시피)
            </Text>
            <TouchableOpacity
              style={styles.stepGuideLinkBtn}
              onPress={() => setRecipeModalOpen(true)}
              activeOpacity={0.75}
            >
              <Text style={styles.stepGuideLinkText}>📖 단계별 만드는 법</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fruitPreviewRow}>
            <View style={styles.fruitThumbBox}>
              {activeFruitImage ? (
                <Image
                  source={activeFruitImage}
                  style={styles.fruitThumbImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.fruitThumbPlaceholder}>🍶</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fruitPreviewName}>{selectedFruit.liquorName}</Text>
              <Text style={styles.fruitPreviewSeason}>제철·판매철: {selectedFruit.season}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setFruitDropdownOpen(!fruitDropdownOpen)}
            activeOpacity={0.8}
          >
            <View>
              <Text style={styles.dropdownButtonText}>{selectedFruit.name}</Text>
              <Text style={styles.selectedSeasonText}>
                추천 {selectedFruit.recLiquorL}L · {selectedFruit.recAbv}도 · 숙성{' '}
                {selectedFruit.harvestDays}일
              </Text>
            </View>
            <Text style={styles.dropdownArrow}>{fruitDropdownOpen ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {fruitDropdownOpen && (
            <View style={styles.dropdownList}>
              {FRUITS.map((fruit) => {
                const isSelected = fruit.name === selectedFruit.name;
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
              placeholder="예: 1.0"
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
              placeholder="예: 1.8"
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
              placeholder="예: 35 또는 50"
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
              placeholder="예: 0"
            />
            <Text style={styles.unitText}>kg</Text>
          </View>

          <Text style={styles.inputLabel}>담근 날짜</Text>
          <View style={styles.dateRow}>
            <TouchableOpacity
              style={[styles.dateInput, styles.dateDisplayBtn]}
              onPress={openBrewDateCalendar}
              activeOpacity={0.8}
            >
              <Text style={styles.dateDisplayText}>{brewDate}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.calendarBtn}
              onPress={openBrewDateCalendar}
              activeOpacity={0.8}
            >
              <Text style={styles.calendarBtnText}>📅 달력</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.todayBtn}
              onPress={() => setBrewDate(getTodayString())}
            >
              <Text style={styles.todayBtnText}>오늘</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.harvestBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.harvestLabel}>
                추천 과일 건지는 날 ({selectedFruit.name} · {selectedFruit.harvestDays}일 뒤)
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

      {/* 전 과일 13종 단계별 만드는 법 모달 */}
      <Modal
        visible={recipeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRecipeModalOpen(false)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.recipeModalCard}>
            <View style={styles.recipeModalHeader}>
              <View>
                <Text style={styles.recipeModalTitle}>
                  📖 {selectedFruit.liquorName} 만드는 법
                </Text>
                <Text style={styles.recipeModalSub}>
                  추천 {selectedFruit.recLiquorL}L / {selectedFruit.recAbv}도 / 설탕{' '}
                  {selectedFruit.recSugarKg}kg · {selectedFruit.harvestDays}일
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setRecipeModalOpen(false)}
                style={styles.recipeCloseBtn}
              >
                <Text style={styles.recipeCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.recipeChipsScroll} horizontal showsHorizontalScrollIndicator={false}>
              {FRUITS.map((fruit) => {
                const active = fruit.name === selectedFruit.name;
                return (
                  <TouchableOpacity
                    key={fruit.name}
                    style={[styles.recipeChip, active && styles.recipeChipActive]}
                    onPress={() => handleSelectFruit(fruit)}
                  >
                    <Text style={[styles.recipeChipText, active && styles.recipeChipTextActive]}>
                      {fruit.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView style={styles.recipeStepsScroll}>
              {activeFruitImage ? (
                <Image
                  source={activeFruitImage}
                  style={styles.recipeBannerImage}
                  resizeMode="cover"
                />
              ) : null}

              {selectedFruit.steps.map((step, index) => (
                <View key={index} style={styles.stepCard}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDetail}>{step.detail}</Text>
                </View>
              ))}

              <View style={styles.stepCautionCard}>
                <Text style={styles.stepCautionTitle}>⚠️ 안전·보관 참고</Text>
                <Text style={styles.stepCautionText}>{selectedFruit.caution}</Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.recipeDoneBtn}
              onPress={() => setRecipeModalOpen(false)}
            >
              <Text style={styles.recipeDoneBtnText}>계산기로 돌아가기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 달력 모달 (담근 날짜 / 숙성일지 과일 건지는 날 공용) */}
      <Modal
        visible={calendarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarOpen(false)}
      >
        <View style={styles.modalCenterOverlay}>
          <View style={styles.calendarModalCard}>
            <Text style={styles.calendarSubBanner}>{calendarModalTitle}</Text>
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
                const isSelected = cellDateStr === calendarSelectedDateStr;
                const isToday = cellDateStr === getTodayString();

                return (
                  <TouchableOpacity
                    key={`day-${day}`}
                    style={[
                      styles.dayCell,
                      isToday && styles.dayCellToday,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => handleSelectCalendarDay(day)}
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
                onPress={() => applyPickedDate(getTodayString())}
              >
                <Text style={styles.calTodaySelectText}>오늘 날짜 선택</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calCloseBtn}
                onPress={() => setCalendarOpen(false)}
              >
                <Text style={styles.calCloseText}>닫기</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 특이사항 메모 입력 모달 */}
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

      {/* 왼쪽 드로어 메뉴 (내 담금주 숙성일지) */}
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

            <View style={styles.drawerSectionHeader}>
              <Text style={styles.drawerSectionTitle}>
                📔 내 담금주 숙성일지 ({journals.length})
              </Text>
              <Text style={styles.sortOrderHint}>담근 날짜순 (최신이 맨 아래)</Text>
            </View>

            <ScrollView style={styles.journalList}>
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
                  const progressText = getHarvestProgressText(item, currentDateNow);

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
                              style={styles.bellToggleBtn}
                              onPress={() => handleToggleItemAlarm(item)}
                              activeOpacity={0.7}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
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
                            <TouchableOpacity
                              style={styles.inlineCalendarBtn}
                              onPress={() => openJournalHarvestCalendar(item)}
                              activeOpacity={0.75}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
                            >
                              <Text style={styles.inlineCalendarIcon}>📅</Text>
                            </TouchableOpacity>
                          </View>

                          <Text style={styles.elapsedDaysLine}>
                            • 숙성 경과: <Text style={styles.elapsedDaysValue}>{elapsedLabel}</Text>
                          </Text>

                          {progressText ? (
                            <Text style={styles.progressLine}>• 진행 상황: {progressText}</Text>
                          ) : null}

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
  recipeHeaderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E6EFE8',
  },
  recipeHeaderBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2E5A36',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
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
  fruitHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  inputLabelNoMargin: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374138',
  },
  stepGuideLinkBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#FFF8F0',
    borderWidth: 1,
    borderColor: '#F5D6B8',
  },
  stepGuideLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C05621',
  },
  fruitPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAF6',
    borderWidth: 1,
    borderColor: '#E6ECE2',
  },
  fruitThumbBox: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: '#E6EFE8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fruitThumbImage: {
    width: '100%',
    height: '100%',
  },
  fruitThumbPlaceholder: {
    fontSize: 24,
  },
  fruitPreviewName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#222222',
  },
  fruitPreviewSeason: {
    fontSize: 12,
    color: '#2E5A36',
    marginTop: 2,
    fontWeight: '500',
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
  recipeModalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '84%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    elevation: 6,
  },
  recipeModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ECEFE8',
  },
  recipeModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#222222',
  },
  recipeModalSub: {
    fontSize: 12,
    color: '#5C6F5E',
    marginTop: 3,
  },
  recipeCloseBtn: {
    padding: 4,
  },
  recipeCloseText: {
    fontSize: 20,
    color: '#666666',
  },
  recipeChipsScroll: {
    marginTop: 10,
    marginBottom: 10,
    maxHeight: 38,
  },
  recipeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F2F5EF',
    marginRight: 6,
  },
  recipeChipActive: {
    backgroundColor: '#2E5A36',
  },
  recipeChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#374138',
  },
  recipeChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  recipeStepsScroll: {
    maxHeight: 340,
  },
  recipeBannerImage: {
    width: '100%',
    height: 170,
    borderRadius: 12,
    marginBottom: 12,
  },
  stepCard: {
    backgroundColor: '#F8FAF6',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E8E0',
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#2E5A36',
    marginBottom: 4,
  },
  stepDetail: {
    fontSize: 13,
    color: '#333333',
    lineHeight: 19,
  },
  stepCautionCard: {
    backgroundColor: '#FFF8F6',
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F5D0C5',
  },
  stepCautionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B91C1C',
    marginBottom: 3,
  },
  stepCautionText: {
    fontSize: 12.5,
    color: '#4A2525',
    lineHeight: 18,
  },
  recipeDoneBtn: {
    marginTop: 10,
    backgroundColor: '#2E5A36',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  recipeDoneBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  calendarModalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    elevation: 6,
  },
  calendarSubBanner: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2E5A36',
    marginBottom: 6,
    textAlign: 'center',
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
    width: '84%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    height: '100%',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 20) + 10 : 44,
    paddingHorizontal: 16,
  },
  drawerBackdrop: {
    flex: 1,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8E0',
  },
  drawerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2C3E2D',
  },
  drawerClose: {
    fontSize: 22,
    color: '#555555',
    padding: 4,
  },
  drawerSectionHeader: {
    marginTop: 16,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  drawerSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2E5A36',
  },
  sortOrderHint: {
    fontSize: 11,
    color: '#777777',
  },
  journalList: {
    flex: 1,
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
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: '#FAFBF9',
    overflow: 'hidden',
  },
  journalSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  journalSummaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#222222',
  },
  plusMinusIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2E5A36',
    paddingLeft: 8,
  },
  journalDetailBox: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E6ECE2',
    backgroundColor: '#FFFFFF',
  },
  journalDetailLine: {
    fontSize: 14,
    color: '#333333',
    marginBottom: 5,
  },
  harvestLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  bellToggleBtn: {
    marginBottom: 5,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  bellIcon: {
    fontSize: 16,
  },
  bellActive: {
    opacity: 1,
    color: '#EAB308',
  },
  bellInactive: {
    opacity: 0.45,
    color: '#9CA3AF',
  },
  inlineCalendarBtn: {
    marginBottom: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#F0F4EE',
  },
  inlineCalendarIcon: {
    fontSize: 15,
  },
  elapsedDaysLine: {
    fontSize: 13.5,
    color: '#2E5A36',
    marginBottom: 5,
    fontWeight: '600',
  },
  elapsedDaysValue: {
    fontWeight: '800',
    color: '#2E5A36',
  },
  progressLine: {
    fontSize: 13,
    color: '#7C4A1E',
    marginBottom: 5,
    fontWeight: '600',
  },
  journalDetailSub: {
    fontSize: 12,
    color: '#666666',
    marginTop: 4,
    lineHeight: 17,
  },
  memoSavedBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F7F9F4',
    borderWidth: 1,
    borderColor: '#E2E8DD',
  },
  memoSavedLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2E5A36',
    marginBottom: 3,
  },
  memoSavedText: {
    fontSize: 13,
    color: '#2B2B2B',
    lineHeight: 18,
  },
  journalActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  memoIconBtn: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 6,
    backgroundColor: '#E6EFE8',
  },
  memoIconBtnText: {
    color: '#2E5A36',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  deleteBtnText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
  },
});
