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

interface FruitInfo {
  name: string;
  liquorName: string;
  moistureRate: number; // 과일 수분 용출 비율 (kg당 L 환산 근사치)
  harvestDays: number;  // 권장 과일 건지는 일수
  flavorProfile: {
    high: string;   // 35도 이상 담금주 사용 시
    medium: string; // 25~34도 담금주 사용 시
    low: string;    // 25도 미만 담금주 사용 시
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
}

const STORAGE_KEY = '@fruit_liquor_journal_v1';

// 가나다순 정렬된 과일 데이터 (11종)
const FRUITS: FruitInfo[] = [
  {
    name: '개복숭아',
    liquorName: '개복숭아주',
    moistureRate: 0.55,
    harvestDays: 90,
    flavorProfile: {
      high: '야생 복숭아 특유의 화사하고 짙은 꽃향기가 고도수 알코올에 선명하게 우러나며 깔끔하게 떨어집니다.',
      medium: '새콤달콤한 과육의 산미와 은은한 복숭아 향이 조화롭게 어우러집니다.',
      low: '부드럽고 가벼운 과실주 느낌으로 식전주로 즐기기 좋습니다.',
    },
  },
  {
    name: '대추',
    liquorName: '대추주',
    moistureRate: 0.15,
    harvestDays: 180,
    flavorProfile: {
      high: '설탕 없이도 대추 자체의 깊은 단맛과 구수한 한방 풍미가 묵직하고 진하게 배어납니다.',
      medium: '은은한 단향과 부드러운 바디감이 살아나 목넘김이 편안합니다.',
      low: '가볍고 달큰한 대추 향이 감돌아 부담 없이 마시기 좋습니다.',
    },
  },
  {
    name: '돌배',
    liquorName: '돌배주',
    moistureRate: 0.65,
    harvestDays: 180,
    flavorProfile: {
      high: '돌배의 시원하고 청량한 배즙 향과 은은한 산미가 고도수와 만나 깊은 여운을 남깁니다.',
      medium: '달콤하고 시원한 배 특유의 풍미가 부드럽게 퍼집니다.',
      low: '수분이 많이 우러나 산뜻하고 청량한 과실주로 완성됩니다.',
    },
  },
  {
    name: '매실',
    liquorName: '매실주',
    moistureRate: 0.6,
    harvestDays: 90,
    flavorProfile: {
      high: '청매실의 풋풋하고 상큼한 산미가 변질 없이 깔끔하고 쨍하게 추출됩니다.',
      medium: '새콤달콤한 전통 매실주 특유의 균형 잡힌 맛과 향이 살아납니다.',
      low: '도수가 낮아 가볍고 상큼하게 즐기기 좋으나 서늘한 곳에서 보관하세요.',
    },
  },
  {
    name: '모과',
    liquorName: '모과주',
    moistureRate: 0.35,
    harvestDays: 120,
    flavorProfile: {
      high: '모과 껍질의 강렬하고 향긋한 아로마와 쌉쌀한 풍미가 황금빛으로 깊게 우러납니다.',
      medium: '향긋한 모과 향과 은은한 떫은맛이 어우러져 깊은 풍미를 냅니다.',
      low: '향긋함이 부드럽게 퍼지며 목넘김이 순한 모과주가 됩니다.',
    },
  },
  {
    name: '무화과',
    liquorName: '무화과주',
    moistureRate: 0.65,
    harvestDays: 60,
    flavorProfile: {
      high: '무화과의 농밀한 단맛과 독특한 크리미한 향이 고도수 속에서 깔끔하게 잡힙니다.',
      medium: '부드럽고 달콤한 과육의 풍미가 은은하게 녹아듭니다.',
      low: '수분 함량이 높아 순하고 달콤한 디저트 와인 같은 느낌을 줍니다.',
    },
  },
  {
    name: '복분자',
    liquorName: '복분자주',
    moistureRate: 0.7,
    harvestDays: 60,
    flavorProfile: {
      high: '진한 루비빛 색감과 베리류 특유의 묵직한 산미, 깊은 풍미가 선명하게 살아납니다.',
      medium: '새콤달콤한 복분자 과즙과 술의 조화가 가장 안정적으로 어우러집니다.',
      low: '과즙 비율이 높아 진하고 부드러운 과실주 풍미가 납니다.',
    },
  },
  {
    name: '비파',
    liquorName: '비파주',
    moistureRate: 0.55,
    harvestDays: 120,
    flavorProfile: {
      high: '비파 특유의 살구와 배를 합친 듯한 우아한 향과 은은한 아몬드 뉘앙스가 깊게 배어납니다.',
      medium: '부드러운 단맛과 은은한 과일 향이 조화롭게 어우러집니다.',
      low: '가볍고 산뜻한 과일 향이 돋보이는 순한 술이 됩니다.',
    },
  },
  {
    name: '살구',
    liquorName: '살구주',
    moistureRate: 0.6,
    harvestDays: 90,
    flavorProfile: {
      high: '잘 익은 살구의 화사한 향기와 상큼한 산미가 선명하고 깔끔하게 추출됩니다.',
      medium: '달콤새콤한 살구 과즙의 풍미와 부드러운 알코올감이 잘 어울립니다.',
      low: '산뜻하고 가벼운 과일 향이 살아나 부담 없이 즐기기 좋습니다.',
    },
  },
  {
    name: '오디',
    liquorName: '오디주',
    moistureRate: 0.7,
    harvestDays: 60,
    flavorProfile: {
      high: '검붉은 오디의 묵직한 단맛과 깊은 바디감이 고도수와 만나 와인처럼 진하게 숙성됩니다.',
      medium: '부드러운 단맛과 은은한 베리 향이 조화롭게 어우러집니다.',
      low: '과즙이 풍부하게 우러나 달콤하고 순한 과실주가 됩니다.',
    },
  },
  {
    name: '자두',
    liquorName: '자두주',
    moistureRate: 0.7,
    harvestDays: 90,
    flavorProfile: {
      high: '자두 껍질의 상큼한 산미와 붉은 빛깔이 고도수에 깔끔하게 우러나 뒷맛이 개운합니다.',
      medium: '새콤달콤한 자두 과즙과 술이 어우러져 화사한 풍미를 냅니다.',
      low: '수분이 많아 도수가 많이 낮아지므로 가볍고 상큼하게 마시기 좋습니다.',
    },
  },
];

const getTodayString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const addDays = (dateStr: string, days: number): string => {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '날짜 형식 확인 필요';
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (isNaN(date.getTime())) return '날짜 형식 확인 필요';
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function App() {
  // 계산 입력 상태
  const [selectedFruit, setSelectedFruit] = useState<FruitInfo>(FRUITS[3]); // 기본값: 매실
  const [fruitDropdownOpen, setFruitDropdownOpen] = useState(false);
  const [fruitKg, setFruitKg] = useState('1.0');
  const [liquorL, setLiquorL] = useState('1.8');
  const [baseAbv, setBaseAbv] = useState('35');
  const [sugarKg, setSugarKg] = useState('0');
  const [brewDate, setBrewDate] = useState(getTodayString());

  // 팁 펼치기 상태
  const [tipExpanded, setTipExpanded] = useState(false);

  // 왼쪽 메뉴 & 숙성일지 상태
  const [menuOpen, setMenuOpen] = useState(false);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [expandedJournalIds, setExpandedJournalIds] = useState<Record<string, boolean>>({});

  // 저장된 숙성일지 불러오기
  useEffect(() => {
    const loadJournals = async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (saved) {
          setJournals(JSON.parse(saved));
        }
      } catch (e) {
        console.error('숙성일지 불러오기 실패:', e);
      }
    };
    loadJournals();
  }, []);

  // 계산 결과 (예상 최종 도수, 예상량, 권장 병 크기, 예상 맛)
  const calcResult = useMemo(() => {
    const fKg = parseFloat(fruitKg) || 0;
    const lL = parseFloat(liquorL) || 0;
    const abv = parseFloat(baseAbv) || 0;
    const sKg = parseFloat(sugarKg) || 0;

    // 순수 알코올 양 (L)
    const pureAlcohol = lL * (abv / 100);
    // 과일에서 용출되는 수분(L) + 설탕 용해 부피(kg당 약 0.62L)
    const extractedWater = fKg * selectedFruit.moistureRate;
    const sugarVolume = sKg * 0.62;

    // 최종 예상 액체량 (L)
    const finalVolume = lL + extractedWater + sugarVolume;
    // 예상 최종 도수 (%)
    const finalAbv = finalVolume > 0 ? (pureAlcohol / finalVolume) * 100 : 0;

    // 담금주병 권장 용량 계산 (과일 부피 약 1.1L/kg + 술 부피 L + 여유 공간 20%)
    const totalRawVolume = fKg * 1.1 + lL + sugarVolume;
    const recommendedMinL = totalRawVolume * 1.2;
    let bottleRecommendation = '';
    if (recommendedMinL <= 1.5) bottleRecommendation = '1.5L ~ 2L 유리병 권장';
    else if (recommendedMinL <= 2.5) bottleRecommendation = '2.5L ~ 3L 유리병 권장';
    else if (recommendedMinL <= 3.5) bottleRecommendation = '3.5L ~ 4L 유리병 권장';
    else if (recommendedMinL <= 4.5) bottleRecommendation = '4.5L ~ 5L 유리병 권장';
    else if (recommendedMinL <= 7.5) bottleRecommendation = '8L 유리병 권장';
    else bottleRecommendation = `${Math.ceil(recommendedMinL)}L 이상 대형 유리병 권장`;

    // 도수에 따른 맛 표현 선택
    let expectedTaste = selectedFruit.flavorProfile.medium;
    if (abv >= 35) {
      expectedTaste = selectedFruit.flavorProfile.high;
    } else if (abv < 25) {
      expectedTaste = selectedFruit.flavorProfile.low;
    }

    const harvestDate = addDays(brewDate, selectedFruit.harvestDays);

    return {
      finalAbv: finalAbv.toFixed(1),
      finalVolume: finalVolume.toFixed(2),
      bottleRecommendation,
      expectedTaste,
      harvestDate,
    };
  }, [fruitKg, liquorL, baseAbv, sugarKg, selectedFruit, brewDate]);

  // 숙성일지 저장하기
  const handleSaveJournal = async () => {
    if (!brewDate.trim()) {
      Alert.alert('알림', '담근 날짜를 입력해 주세요.');
      return;
    }

    const newEntry: JournalEntry = {
      id: Date.now().toString(),
      liquorName: selectedFruit.liquorName,
      fruitName: selectedFruit.name,
      brewDate: brewDate.trim(),
      harvestDate: calcResult.harvestDate,
      baseAbv: parseFloat(baseAbv) || 0,
      expectedAbv: calcResult.finalAbv,
      expectedVolume: calcResult.finalVolume,
      fruitKg: fruitKg || '0',
      liquorL: liquorL || '0',
    };

    const updated = [newEntry, ...journals];
    setJournals(updated);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      Alert.alert(
        '저장 완료',
        `${newEntry.liquorName} 기록이 저장되었습니다.\n왼쪽 상단 메뉴(☰)의 [내 담금주 숙성일지]에서 확인할 수 있습니다.`
      );
    } catch (e) {
      Alert.alert('오류', '저장에 실패했습니다.');
    }
  };

  // 숙성일지 항목 삭제
  const handleDeleteJournal = (id: string) => {
    Alert.alert('기록 삭제', '이 숙성일지 기록을 삭제할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          const updated = journals.filter((item) => item.id !== id);
          setJournals(updated);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        },
      },
    ]);
  };

  // 숙성일지 펼치기/접기 토글
  const toggleJournalItem = (id: string) => {
    setExpandedJournalIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F6F7F4" />

      {/* 상단 헤더 (왼쪽 메뉴 버튼 포함) */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => setMenuOpen(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>담금주 계산기</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* 상단 결과 카드 */}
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

          {/* 결과 카드 하단 팁 버튼 */}
          <TouchableOpacity
            style={styles.tipToggleBtn}
            onPress={() => setTipExpanded(!tipExpanded)}
            activeOpacity={0.8}
          >
            <Text style={styles.tipToggleText}>
              💡 담금주 팁 (병 권장 & 예상 맛) {tipExpanded ? '▲' : '▼'}
            </Text>
          </TouchableOpacity>

          {tipExpanded && (
            <View style={styles.tipContentBox}>
              <View style={styles.tipSection}>
                <Text style={styles.tipSectionTitle}>🫙 담금주병 권장</Text>
                <Text style={styles.tipSectionText}>
                  현재 재료량(과일 {fruitKg || 0}kg + 술 {liquorL || 0}L) 기준{' '}
                  <Text style={styles.boldText}>{calcResult.bottleRecommendation}</Text>
                </Text>
              </View>
              <View style={[styles.tipSection, { marginTop: 10 }]}>
                <Text style={styles.tipSectionTitle}>
                  🥂 예상되는 맛 ({selectedFruit.name} · {baseAbv || 0}도 기준)
                </Text>
                <Text style={styles.tipSectionText}>{calcResult.expectedTaste}</Text>
              </View>
            </View>
          )}
        </View>

        {/* 입력 폼 영역 */}
        <View style={styles.formCard}>
          {/* 1. 과일 종류 선택 (가나다순 드롭다운) */}
          <Text style={styles.inputLabel}>과일 종류 선택</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setFruitDropdownOpen(!fruitDropdownOpen)}
            activeOpacity={0.8}
          >
            <Text style={styles.dropdownButtonText}>{selectedFruit.name}</Text>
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
                    onPress={() => {
                      setSelectedFruit(fruit);
                      setFruitDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        isSelected && styles.dropdownItemTextSelected,
                      ]}
                    >
                      {fruit.name}
                    </Text>
                    <Text style={styles.dropdownItemSub}>
                      권장 숙성 {fruit.harvestDays}일
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* 2. 과일 무게 (kg) */}
          <Text style={styles.inputLabel}>과일 무게 (kg)</Text>
          <View style={styles.inputWithUnit}>
            <TextInput
              style={styles.textInput}
              keyboardType="decimal-pad"
              value={fruitKg}
              onChangeText={setFruitKg}
              placeholder="예: 1.2"
            />
            <Text style={styles.unitText}>kg</Text>
          </View>

          {/* 3. 담금주 용량 (L) */}
          <Text style={styles.inputLabel}>담금주 용량 (L)</Text>
          <View style={styles.inputWithUnit}>
            <TextInput
              style={styles.textInput}
              keyboardType="decimal-pad"
              value={liquorL}
              onChangeText={setLiquorL}
              placeholder="예: 1.1"
            />
            <Text style={styles.unitText}>L</Text>
          </View>

          {/* 담금주 도수 (%) */}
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

          {/* 설탕 무게 (kg) */}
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

          {/* 5. 담근 날짜 설정 */}
          <Text style={styles.inputLabel}>담근 날짜</Text>
          <View style={styles.dateRow}>
            <TextInput
              style={[styles.textInput, styles.dateInput]}
              value={brewDate}
              onChangeText={setBrewDate}
              placeholder="YYYY-MM-DD"
            />
            <TouchableOpacity
              style={styles.todayBtn}
              onPress={() => setBrewDate(getTodayString())}
            >
              <Text style={styles.todayBtnText}>오늘</Text>
            </TouchableOpacity>
          </View>

          {/* 6. 과일 건지는 날 (과일별 추천일 자동 반영) */}
          <View style={styles.harvestBox}>
            <Text style={styles.harvestLabel}>
              추천 과일 건지는 날 ({selectedFruit.name} · {selectedFruit.harvestDays}일 뒤)
            </Text>
            <Text style={styles.harvestDateText}>{calcResult.harvestDate}</Text>
          </View>

          {/* 4. 나의 숙성일지 기록하기 버튼 (메인 하단엔 리스트 미표시) */}
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSaveJournal}
            activeOpacity={0.85}
          >
            <Text style={styles.saveButtonText}>나의 숙성일지 기록하기</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* 7, 8, 9. 왼쪽 드로어 메뉴 (내 담금주 숙성일지 포함) */}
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
            </View>

            <ScrollView style={styles.journalList}>
              {journals.length === 0 ? (
                <Text style={styles.emptyJournalText}>
                  아직 저장된 숙성일지가 없습니다.{'\n'}메인 화면에서 기록을 저장해 보세요.
                </Text>
              ) : (
                journals.map((item) => {
                  const isExpanded = !!expandedJournalIds[item.id];
                  return (
                    <View key={item.id} style={styles.journalCard}>
                      {/* 간단 표현: 돌배주 - 담근날짜 (- / +) */}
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

                      {/* 펼쳤을 때 상세 정보 */}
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
                          <Text style={styles.journalDetailLine}>
                            • 과일 건지는 날:{' '}
                            <Text style={styles.highlightText}>{item.harvestDate}</Text>
                          </Text>
                          <Text style={styles.journalDetailSub}>
                            (과일 {item.fruitKg}kg / 술 {item.liquorL}L / 예상량{' '}
                            {item.expectedVolume}L)
                          </Text>

                          <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => handleDeleteJournal(item.id)}
                          >
                            <Text style={styles.deleteBtnText}>기록 삭제</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>

          {/* 오른쪽 빈 영역 누르면 메뉴 닫기 */}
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
    paddingVertical: 12,
    backgroundColor: '#FAFBF9',
  },
  dropdownButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222222',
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
    color: '#222222',
  },
  dropdownItemTextSelected: {
    fontWeight: '700',
    color: '#2E5A36',
  },
  dropdownItemSub: {
    fontSize: 12,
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
    borderWidth: 1,
    borderColor: '#CBD5C0',
    borderRadius: 10,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 14,
  },
  todayBtn: {
    backgroundColor: '#E6EFE8',
    paddingHorizontal: 14,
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
    fontWeight: '600',
    flex: 1,
  },
  harvestDateText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#C05621',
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
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  drawerContainer: {
    width: '82%',
    maxWidth: 340,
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
    marginTop: 18,
    marginBottom: 10,
  },
  drawerSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2E5A36',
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
  journalDetailSub: {
    fontSize: 12,
    color: '#777777',
    marginTop: 4,
  },
  deleteBtn: {
    marginTop: 10,
    alignSelf: 'flex-end',
    paddingVertical: 5,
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
