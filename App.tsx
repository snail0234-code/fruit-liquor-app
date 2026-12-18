{/* 저장한 레시피 폼 팝업 */}
      <Modal
        visible={!!recipePopup}
        transparent
        animationType="fade"
        onRequestClose={() => setRecipePopup(null)}
      >
        <View style={styles.modalCenterOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={() => setRecipePopup(null)}
          />
          <View style={styles.recipePopupCard}>
            <TouchableOpacity
              style={styles.recipePopupHeader}
              onPress={() => setRecipePopup(null)}
              activeOpacity={0.75}
            >
              <Text style={styles.recipePopupTitle}>
                {recipePopup?.kind === 'trad'
                  ? recipePopup.item.title
                  : recipePopup?.kind === 'damgeum'
                  ? recipePopup.item.liquorName
                  : ''}
              </Text>
              <Text style={styles.recipePopupCloseHint}>다시 눌러 닫기 ✕</Text>
            </TouchableOpacity>

            <ScrollView
              style={styles.recipePopupScroll}
              contentContainerStyle={{ paddingBottom: 24 }}
              showsVerticalScrollIndicator
              nestedScrollEnabled
            >
              {/* 기존 recipePopup 내부 콘텐츠 동일 */}
            </ScrollView>
          </View>
        </View>
      </Modal>
