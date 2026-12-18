import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useState } from 'react';
import {Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import Input from '../common/Input';
import Button from '../common/Button';
import SelectField from '../common/SelectField';
import OptionPickerModal from '../common/OptionPickerModal';
import { colors, typography, typeScale } from '../../theme';
import { paymentService } from '../../services/paymentService';
import { pickList } from '../../utils/http';

import AppText from '../../components/common/AppText';
const FALLBACK_BANKS = [
  'Access Bank',
  'Fidelity Bank',
  'First Bank of Nigeria',
  'Guaranty Trust Bank (GTBank)',
  'United Bank for Africa (UBA)',
  'Zenith Bank',
  'Wema Bank',
  'Sterling Bank',
  'Union Bank of Nigeria',
  'Stanbic IBTC Bank',
];

const WalletWithdrawModal = ({
  visible,
  onClose,
  onSubmit,
  loading = false,
  userType = 'tenant',
  walletBalance,
  landlordWallet,
  propertyFeeReserve,
  withdrawForm,
  setWithdrawForm,
  withdrawHistory = [],
  onSwitchToFund,
}) => {
  useInterfaceLanguage();
  const [banks, setBanks] = useState([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [accountNameLoading, setAccountNameLoading] = useState(false);
  const [accountNameError, setAccountNameError] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [bankSuggestions, setBankSuggestions] = useState([]);
  const [visibleHistory, setVisibleHistory] = useState(5);

  useEffect(() => {
    if (!visible) return;

    const loadBanks = async () => {
      setBanksLoading(true);
      try {
        const response = await paymentService.getBanks();
        const bankList = pickList(response, ['data']);
        setBanks(
          bankList.length
            ? bankList.map((bank) => bank.name || bank)
            : FALLBACK_BANKS.map((name) => ({ name }))
        );
      } catch (error) {
        setBanks(FALLBACK_BANKS.map((name) => ({ name })));
      } finally {
        setBanksLoading(false);
      }
    };

    loadBanks();
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setConsentChecked(false);
      setAccountNameError('');
    }
  }, [visible]);

  const fetchAccountName = async (bankName, accountNumber) => {
    if (!bankName || !accountNumber || accountNumber.length !== 10) {
      setAccountNameError('');
      return;
    }

    setAccountNameLoading(true);
    setAccountNameError('');

    try {
      const response = await paymentService.verifyBankAccount({
        bank_name: bankName,
        account_number: accountNumber,
      });

      if (response?.success && response.data?.account_name) {
        setWithdrawForm((prev) => ({
          ...prev,
          account_name: response.data.account_name,
        }));
        setAccountNameError('');
      } else {
        setAccountNameError('Unable to fetch account name. Enter manually.');
      }
    } catch (error) {
      setAccountNameError(
        error?.response?.data?.message || 'Failed to verify account. Enter manually.'
      );
    } finally {
      setAccountNameLoading(false);
    }
  };

  // Every bank where this number resolves. A NUBAN is unique per bank, so one number
  // can be real at several fintechs at once — we suggest them and let the person pick.
  const sweepBanksForNumber = async (accountNumber) => {
    setAccountNameLoading(true);
    setAccountNameError('');
    try {
      const response = await paymentService.resolveAccountAcrossBanks(accountNumber);
      const matches = response?.data?.matches || [];
      setBankSuggestions(matches);

      if (matches.length === 1) {
        setWithdrawForm((prev) => ({
          ...prev,
          bank_name: matches[0].bank_name,
          account_name: matches[0].account_name,
        }));
      } else if (matches.length === 0) {
        setAccountNameError('No bank matched this number. Pick your bank manually.');
      }
    } catch (error) {
      setBankSuggestions([]);
      setAccountNameError(
        error?.response?.data?.message || 'Could not check this number. Pick your bank manually.'
      );
    } finally {
      setAccountNameLoading(false);
    }
  };

  const handleAccountNumberChange = (value) => {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 10);
    setWithdrawForm((prev) => ({
      ...prev,
      account_number: digits,
      account_name: prev.account_name && digits.length === 10 ? prev.account_name : '',
    }));
    setBankSuggestions([]);

    if (digits.length === 10) {
      // Sweep first: it tells us which bank the number actually belongs to.
      sweepBanksForNumber(digits);
    }
  };

  const handleSuggestionSelect = (match) => {
    setWithdrawForm((prev) => ({
      ...prev,
      bank_name: match.bank_name,
      account_name: match.account_name,
    }));
    setBankSuggestions([]);
    setAccountNameError('');
  };

  const handleBankSelect = (bankName) => {
    setWithdrawForm((prev) => ({
      ...prev,
      bank_name: bankName,
      account_name: '',
    }));
    setShowBankPicker(false);

    if (withdrawForm.account_number?.length === 10) {
      fetchAccountName(bankName, withdrawForm.account_number);
    }
  };

  const handleClose = () => {
    setConsentChecked(false);
    setAccountNameError('');
    onClose?.();
  };

  const bankOptions = banks.map((bank) => ({
    label: bank.name || bank,
    value: bank.name || bank,
  }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <Icon name="cash-outline" size={22} color={colors.blue} />
              <AppText accessibilityRole="header" style={styles.title}>{ui("Withdraw Funds")}</AppText>
            </View>
            <TouchableOpacity onPress={handleClose}>
              <Icon name="close" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {userType === "tenant" ? (
              <View style={styles.balanceCard}>
                <AppText style={styles.balanceLabel}>{ui("Available Wallet Balance")}</AppText>
                <AppText style={styles.balanceValue}>
                  {walletBalance !== null && walletBalance !== undefined
                    ? ui("₦{value0}", {value0: (Number(walletBalance).toLocaleString())})
                    : '—'}
                </AppText>
              </View>
            ) : landlordWallet ? (
              <View style={styles.landlordGrid}>
                <View style={[styles.balanceCard, styles.balanceCardGreen]}>
                  <AppText style={styles.balanceLabel}>{ui("Available to Withdraw")}</AppText>
                  <AppText style={styles.balanceValue}>
                    {landlordWallet.available_to_withdraw == null ? '—' : `₦${Number(landlordWallet.available_to_withdraw).toLocaleString()}`}
                  </AppText>
                </View>
                <View style={[styles.balanceCard, styles.balanceCardAmber]}>
                  <AppText style={styles.balanceLabel}>{ui("Pending (14-day hold)")}</AppText>
                  <AppText style={styles.balanceValue}>
                    {landlordWallet.pending_balance == null ? '—' : `₦${Number(landlordWallet.pending_balance).toLocaleString()}`}
                  </AppText>
                </View>
              </View>
            ) : (
              <View style={styles.balanceCard}>
                <AppText style={styles.balanceLabel}>{ui("Available to Withdraw")}</AppText>
                <AppText style={styles.balanceValue}>—</AppText>
                <AppText style={styles.balanceNote}>
                  {ui('Balance unavailable right now. Reconnect to refresh it.')}
                </AppText>
              </View>
            )}

            {propertyFeeReserve?.reserve_required &&
            Number(propertyFeeReserve?.amount_due || 0) > 0 ? (
              <View style={styles.warningCard}>
                <Icon name="warning-outline" size={18} color="#b45309" />
                <AppText style={styles.warningText}>
                  {(propertyFeeReserve.fee_label || ui("Landlord Property Charges"))}{ui("reserve: ₦")}{Number(propertyFeeReserve.amount_due || 0).toLocaleString()}{ui(" is due on")}{' '}
                  {new Date(propertyFeeReserve.due_at).toLocaleDateString()}.
                </AppText>
              </View>
            ) : null}

            <Input
              label={ui("Amount (₦)")}
              value={withdrawForm.amount}
              onChangeText={(value) =>
                setWithdrawForm((prev) => ({ ...prev, amount: value }))
              }
              placeholder={ui("Enter amount to withdraw")}
              keyboardType="number-pad"
            />

            <SelectField
              label={ui("Bank")}
              value={withdrawForm.bank_name}
              placeholder={banksLoading ? ui("Loading banks...") : ui("Select bank")}
              onPress={() => setShowBankPicker(true)}
              disabled={banksLoading}
            />

            <Input
              label={ui("Account Number")}
              value={withdrawForm.account_number}
              onChangeText={handleAccountNumberChange}
              placeholder={ui("10-digit account number")}
              keyboardType="number-pad"
              maxLength={10}
            />

            {accountNameLoading ? (
              <ActivityIndicator color="#0284c7" />
            ) : null}

            {bankSuggestions.length > 0 ? (
              <View style={styles.suggestionBox}>
                <AppText style={styles.suggestionTitle}>{ui("This number matches")}{bankSuggestions.length}{ui("bank")}{bankSuggestions.length === 1 ? '' : ui("s")}{ui("— pick the one you use:")}</AppText>
                {bankSuggestions.map((match) => (
                  <TouchableOpacity
                    key={match.bank_code}
                    accessibilityRole="button"
                    onPress={() => handleSuggestionSelect(match)}
                    style={styles.suggestionRow}
                  >
                    <View style={styles.suggestionCopy}>
                      <AppText style={styles.suggestionBank}>{match.bank_name}</AppText>
                      <AppText style={styles.suggestionName}>{match.account_name}</AppText>
                    </View>
                    <Icon name="chevron-forward" size={18} color="#0284c7" />
                  </TouchableOpacity>
                ))}
                {visibleHistory < withdrawHistory.length ? (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('More')} onPress={() => setVisibleHistory((count) => count + 8)} style={styles.moreButton}>
                    <AppText style={styles.switchText}>{ui('More')}</AppText>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {accountNameError ? (
              <AppText style={styles.errorText}>{accountNameError}</AppText>
            ) : null}

            <Input
              label={ui("Account Name")}
              value={withdrawForm.account_name}
              onChangeText={(value) =>
                setWithdrawForm((prev) => ({ ...prev, account_name: value }))
              }
              placeholder={ui("Account holder name")}
            />

            <TouchableOpacity
              style={styles.consentRow}
              onPress={() => setConsentChecked((prev) => !prev)}
            >
              <Icon
                name={consentChecked ? 'checkbox' : 'square-outline'}
                size={22}
                color={consentChecked ? '#0284c7' : '#94a3b8'}
              />
              <AppText style={styles.consentText}>{ui("I confirm that my bank details are correct.")}</AppText>
            </TouchableOpacity>

            <Button
              title={ui("Submit Withdrawal")}
              onPress={() => onSubmit?.(consentChecked)}
              loading={loading}
              disabled={
                loading ||
                !withdrawForm.amount ||
                !withdrawForm.bank_name ||
                !withdrawForm.account_number ||
                !withdrawForm.account_name ||
                !consentChecked
              }
            />

            {onSwitchToFund ? (
              <TouchableOpacity style={styles.switchLink} onPress={onSwitchToFund}>
                <AppText style={styles.switchText}>{ui("Need to fund wallet first? Open Fund Wallet")}</AppText>
              </TouchableOpacity>
            ) : null}

            {withdrawHistory.length > 0 ? (
              <View style={styles.historySection}>
                <AppText style={styles.historyTitle}>{ui("Recent Withdrawals")}</AppText>
                {withdrawHistory.slice(0, visibleHistory).map((item) => (
                  <View key={String(item.id)} style={styles.historyItem}>
                    <AppText style={styles.historyAmount}>
                      {item.amount == null ? '—' : `₦${Number(item.amount).toLocaleString()}`}
                    </AppText>
                    <AppText style={styles.historyMeta}>
                      {item.status || ui("pending")} · {item.bank_name || ui("Bank")}
                    </AppText>
                    {item.rejection_reason || item.payout_failed_reason ? (
                      <AppText style={{ color: '#dc2626', fontSize: typeScale.xs, lineHeight: 18, marginTop: 4 }}>{ui("Reason:")}{item.rejection_reason || item.payout_failed_reason}
                      </AppText>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>

      <OptionPickerModal
        visible={showBankPicker}
        title={ui("Select Bank")}
        options={bankOptions}
        onSelect={(option) => handleBankSelect(option.value)}
        onClose={() => setShowBankPicker(false)}
        searchable
        searchPlaceholder={ui("Search banks")}
        emptyText="No matching bank"
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: { borderTopWidth: 3, borderTopColor: colors.accountGold,
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: typography.semibold, fontSize: typeScale.md, lineHeight: 26, color: colors.ink },
  body: { padding: 16, paddingBottom: 28, gap: 12 },
  balanceCard: {
    backgroundColor: '#f0fdfa',
    borderWidth: 1,
    borderColor: '#99f6e4',
    borderRadius: 12,
    padding: 14,
  },
  balanceCardGreen: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  balanceCardAmber: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  landlordGrid: { flexDirection: 'row', gap: 10 },
  balanceLabel: { fontFamily: typography.semibold, color: '#475569', fontSize: typeScale.xs, lineHeight: 18 },
  balanceValue: { fontFamily: typography.bold, color: colors.ink, fontSize: typeScale.lg, lineHeight: 28, marginTop: 4 },
  balanceNote: { color: '#475569', fontSize: typeScale.xs, lineHeight: 18, marginTop: 4 },
  moreButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  warningCard: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 12,
    alignItems: 'flex-start',
  },
  warningText: { flex: 1, color: '#92400e', fontSize: typeScale.xs, lineHeight: 18 },
  errorText: { color: '#dc2626', fontSize: typeScale.xs, lineHeight: 18 },
  suggestionBox: {
    backgroundColor: '#f0f7ff',
    borderColor: '#bfdbfe',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  suggestionTitle: {
    color: '#1e3a8a',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginBottom: 6,
  },
  suggestionRow: {
    alignItems: 'center',
    borderTopColor: '#dbeafe',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  suggestionCopy: { flex: 1, marginRight: 8 },
  suggestionBank: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  suggestionName: {
    color: '#475569',
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 1,
  },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  consentText: { flex: 1, color: '#334155', fontSize: typeScale.reading, lineHeight: 22 },
  switchLink: { alignItems: 'center' },
  switchText: { color: '#0d9488', fontWeight: '600', fontSize: typeScale.xs, lineHeight: 18 },
  historySection: { marginTop: 8 },
  historyTitle: { fontFamily: typography.bold, color: colors.ink, marginBottom: 8 },
  historyItem: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  historyAmount: { fontFamily: typography.bold, color: colors.ink },
  historyMeta: { marginTop: 2, color: colors.muted, fontSize: typeScale.xs, lineHeight: 18 },
});

export default WalletWithdrawModal;
