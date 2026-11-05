import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const GRID_ITEMS = [
  {
    id: 'bike-loan',
    label: 'Bike loan',
    sublabel: 'New two-wheeler, EMI\ncut from salary',
    icon: 'bicycle-outline' as const,
    iconColor: '#ea580c',
    bg: '#fff7ed',
  },
  {
    id: 'personal-loan',
    label: 'Personal loan',
    sublabel: 'For bigger needs, repay\nin easy EMIs',
    icon: 'card-outline' as const,
    iconColor: '#2563eb',
    bg: '#eff6ff',
  },
  {
    id: 'accident-cover',
    label: 'Accident cover',
    sublabel: 'Protection on and off\nthe job',
    icon: 'shield-outline' as const,
    iconColor: '#7c3aed',
    bg: '#f5f3ff',
  },
  {
    id: 'life-cover',
    label: 'Life cover',
    sublabel: "Secure your family's\nfuture.",
    icon: 'heart-outline' as const,
    iconColor: '#e11d48',
    bg: '#fff1f2',
  },
];

export function EwaMoreForYou() {
  return (
    <View style={styles.wrap}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>More for you</Text>
        <Pressable hitSlop={8}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      {/* Featured — Medical insurance */}
      <Pressable style={styles.featured}>
        <View style={styles.featuredIcon}>
          <Ionicons name="shield-checkmark-outline" size={22} color="#0d9488" />
        </View>
        <View style={styles.featuredMeta}>
          <Text style={styles.featuredTag}>FAMILY COVER</Text>
          <Text style={styles.featuredTitle}>Medical insurance</Text>
          <Text style={styles.featuredSub}>Hospital bills covered for you and family. From ₹{'{premium}'}/month.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#64748b" />
      </Pressable>

      {/* 2×2 grid */}
      <View style={styles.grid}>
        {GRID_ITEMS.map((item) => (
          <Pressable key={item.id} style={[styles.gridCard, { backgroundColor: item.bg }]}>
            <View style={[styles.gridIcon, { backgroundColor: item.iconColor + '22' }]}>
              <Ionicons name={item.icon} size={20} color={item.iconColor} />
            </View>
            <Text style={styles.gridLabel}>{item.label}</Text>
            <Text style={styles.gridSub}>{item.sublabel}</Text>
          </Pressable>
        ))}
      </View>

      {/* Footer */}
      <Text style={styles.footer}>
        Advances provided by Emerald (NBFC), our lending partner.{'\n'}
        Fees are shown before you confirm.{' '}
        <Text style={styles.footerLink}>Terms &amp; rules</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  seeAll: { fontSize: 13, fontWeight: '600', color: '#2563eb' },

  featured: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },
  featuredIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#ccfbf1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredMeta: { flex: 1 },
  featuredTag: { fontSize: 10, fontWeight: '700', color: '#0d9488', letterSpacing: 0.5, marginBottom: 2 },
  featuredTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  featuredSub: { fontSize: 12, color: '#64748b', lineHeight: 16 },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  gridCard: {
    width: '47.5%',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  gridIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLabel: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  gridSub: { fontSize: 11, color: '#64748b', lineHeight: 15 },

  footer: { fontSize: 11, color: '#94a3b8', lineHeight: 16, textAlign: 'center' },
  footerLink: { color: '#2563eb', fontWeight: '600' },
});
