import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';

interface FruitPreset {
  name: string;
  moistureRate: number;
  sugarRatio: number;
  liquorRatio: number;
  daysToRemove: number;
}

const FRUIT_PRESETS: FruitPreset[] = [
  { name: '매실', moistureRate: 0.85, sugarRatio: 0.8, liquorRatio: 1.8, daysToRemove: 100 },
  { name: '레몬/라임', moistureRate: 0.88, sugarRatio: 0.5, liquorRatio: 1.5, daysToRemove: 30 },
  { name: '딸기/베리류', moistureRate: 0.90, sugarRatio: 0.3, liquorRatio: 1.5, daysToRemove: 60 },
  { name: '사과/배', moistureRate: 0.85, sugarRatio: 0.2, liquorRatio: 1.8, daysToRemove: 90 },
  { name: '직접 입력', moistureRate: 0.85, sugarRatio: 0.5, liquorRatio: 1.5, daysToRemove: 90 },
];

const LIQUOR_ABV_PRESETS = [25, 30, 35, 50];

export default function App() {
  const [selectedFruit, setSelectedFruit] = useState<FruitPreset>(FRUIT_PRESETS[0]);
  const [fruitWeight, setFruitWeight] = useState<string>('1000');
  const [liquorVolume, setLiquorVolume] = useState<string>('1800');
  const [liquorAbv, setLiquorAbv] = useState<string>('30');
  const [sugarWeight, setSugarWeight] = useState<string>('800');
  const [savedList, setSavedList] = useState<any[]>([]);

  const applyRecommendedRatio = (fruit: FruitPreset, weightStr: string) => {
    const w = parseFloat(weightStr) || 0;
    setSelectedFruit(fruit);
    if (fruit.name !== '직접 입력' && w > 0) {
      setLiquorVolume(Math.round(w * fruit.liquorRatio).toString());
      setSugarWeight(Math.round(w * fruit.sugarRatio).toString());
    }
  };

  const result = useMemo(() => {
    const fWeight = parseFloat(fruitWeight) || 0;
    const lVol = parseFloat(liquorVolume) || 0;
    const abv = parseFloat(liquorAbv) || 0;
    const sWeight = parseFloat(sugarWeight) || 0;

    if (lVol === 0) return { finalAbv: '0.0', totalVolume: 0, recommendedJar: '0.0' };

    const pureAlcohol = lVol * (abv / 100);
    const extractedJuice = fWeight * selectedFruit.moistureRate;
    const dissolvedSugarVolume = sWeight * 0.6;

    const totalLiquidVolume = lVol + extractedJuice + dissolvedSugarVolume;
    const finalAbv = (pureAlcohol / totalLiquidVolume) * 100;
    const recommendedJarLiter = ((totalLiquidVolume + fWeight * 0.4) * 1.2) / 1000;

    return {
      finalAbv: finalAbv.toFixed(1),
      totalVolume: Math.round(totalLiquidVolume),
      recommendedJar: recommendedJarLiter.toFixed(1),
    };
  }, [fruitWeight, liquorVolume, liquorAbv, sugarWeight, selectedFruit]);

  const handleSaveRecord = () => {
    const today = new Date();
    const removeDate = new Date();
    removeDate.setDate(today.getDate() + selectedFruit.daysToRemove);

    const newRecord = {
      id: Date.now().toString(),
      fruit: selectedFruit.name,
      abv: result.finalAbv,
      volume: result.totalVolume,
      startDate: today.toLocaleDateString('ko-KR'),
      removeDate: removeDate.toLocaleDateString('ko-KR'),
      daysLeft: selectedFruit.daysToRemove,
    };

    setSavedList([newRecord, ...savedList]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>🍶 담금주 계산기</Text>
          <Text style={styles.subtitle}>과실주 황금 비율 & 예상 도수 계산</Text>
        </View>

        <View style={styles.resultCard}>
          <View style={styles.resultRow}>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>예상 최종 도수</Text>
              <Text style={styles.resultValue}>{result.finalAbv}%</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>예상 액체량</Text>
              <Text style={styles.resultValue}>{result.totalVolume}ml</Text>
            </View>
          </View>
          <Text style={styles.jarGuide}>
            💡 최소 <Text style={styles.boldText}>{result.recommendedJar}L</Text> 이상의 담금주 병을 권장합니다.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>1. 과일 종류 선택 (자동 비율 추천)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {FRUIT_PRESETS.map((fruit) => (
            <TouchableOpacity
              key={fruit.name}
              style={[
                styles.chip,
                selectedFruit.name === fruit.name && styles.chipSelected,
              ]}
              onPress={() => applyRecommendedRatio(fruit, fruitWeight)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedFruit.name === fruit.name && styles.chipTextSelected,
                ]}
              >
                {fruit.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.sectionTitle}>2. 재료 용량 입력</Text>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>과일 무게 (g)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={fruitWeight}
            onChangeText={(val) => {
              setFruitWeight(val);
              if (selectedFruit.name !== '직접 입력') {
                const w = parseFloat(val) || 0;
                setLiquorVolume(Math.round(w * selectedFruit.liquorRatio).toString());
                setSugarWeight(Math.round(w * selectedFruit.sugarRatio).toString());
              }
            }}
            placeholder="예: 1000"
          />
        </View>

        <View style={styles.inputGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.inputLabel}>담금주 도수 (%)</Text>
            <View style={styles.presetRow}>
              {LIQUOR_ABV_PRESETS.map((abv) => (
                <TouchableOpacity
                  key={abv}
                  style={styles.miniBtn}
                  onPress={() => setLiquorAbv(abv.toString())}
                >
                  <Text style={styles.miniBtnText}>{abv}도</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={liquorAbv}
            onChangeText={setLiquorAbv}
            placeholder="예: 30"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>담금주 용량 (ml)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={liquorVolume}
            onChangeText={setLiquorVolume}
            placeholder="예: 1800"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>설탕 무게 (g)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={sugarWeight}
            onChangeText={setSugarWeight}
            placeholder="예: 800"
          />
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={handleSaveRecord}>
          <Text style={styles.saveButtonText}>+ 내 담금주 숙성 일지에 기록하기</Text>
        </TouchableOpacity>

        {savedList.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>📋 내 담금주 숙성 일지</Text>
            {savedList.map((item) => (
              <View key={item.id} style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyTitle}>
                    {item.fruit}주 ({item.abv}% / {item.volume}ml)
                  </Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>D-{item.daysLeft}</Text>
                  </View>
                </View>
                <Text style={styles.historyDate}>담근 날: {item.startDate}</Text>
                <Text style={styles.historyDate}>과일 건지는 날: {item.removeDate}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
  },
  resultCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  resultItem: {
    alignItems: 'center',
  },
  resultLabel: {
    color: '#94A3B8',
    fontSize: 13,
    marginBottom: 6,
  },
  resultValue: {
    color: '#38BDF8',
    fontSize: 28,
    fontWeight: 'bold',
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: '#334155',
  },
  jarGuide: {
    color: '#E2E8F0',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  boldText: {
    fontWeight: 'bold',
    color: '#FBBF24',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 12,
  },
  chipScroll: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#E2E8F0',
    marginRight: 8,
  },
  chipSelected: {
    backgroundColor: '#0284C7',
  },
  chipText: {
    color: '#475569',
    fontWeight: '600',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  inputGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniBtn: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  miniBtnText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: 'bold',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F172A',
  },
  saveButton: {
    backgroundColor: '#0284C7',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  historySection: {
    marginTop: 28,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  badge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    color: '#D97706',
    fontWeight: 'bold',
    fontSize: 12,
  },
  historyDate: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
});
