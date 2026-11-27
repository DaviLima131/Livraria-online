
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { formatPrice, type CartItem } from './books';
import type {
  DeliveryAddress,
  NewPurchaseOrder,
  PaymentMethod,
  SavedDeliveryAddress,
} from './orders';
const DEMO_SHIPPING_FEE = 15;

const paymentMethods: PaymentMethod[] = [
  'Pix',
  'Cartão de débito',
  'Cartão de crédito',
];

type Props = {
  cart: CartItem[];
  customerName: string;
  initialDeliveryAddress?: DeliveryAddress;
  savedAddresses: SavedDeliveryAddress[];
  onBack: () => void;
  onSaveAddress: (
    label: string,
    details: DeliveryAddress
  ) => Promise<boolean>;
  onSubmitOrder: (order: NewPurchaseOrder) => Promise<void>;
  onComplete: () => void;
};

type InputFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: TextInputProps['keyboardType'];
  maxLength?: number;
  secureTextEntry?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
};

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  maxLength,
  secureTextEntry,
  autoCapitalize = 'none',
  autoComplete,
}: InputFieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A6A39B"
        keyboardType={keyboardType}
        maxLength={maxLength}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={false}
      />
    </View>
  );
}

function pixField(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

function createDemoPixPayload(amount: number) {
  const merchantAccount =
    pixField('00', 'BR.GOV.BCB.PIX') +
    pixField('01', 'demo@bibliotecaonline.invalid');

  const additionalData = pixField('05', 'DEMO');

  const data =
    pixField('00', '01') +
    pixField('01', '11') +
    pixField('26', merchantAccount) +
    pixField('52', '0000') +
    pixField('53', '986') +
    pixField('54', amount.toFixed(2)) +
    pixField('58', 'BR') +
    pixField('59', 'BIBLIOTECA ONLINE DEMO') +
    pixField('60', 'SAO PAULO') +
    pixField('62', additionalData);

  const crcInput = `${data}6304`;
  let crc = 0xffff;

  for (let index = 0; index < crcInput.length; index += 1) {
    crc ^= crcInput.charCodeAt(index) << 8;

    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        crc & 0x8000
          ? ((crc << 1) ^ 0x1021) & 0xffff
          : (crc << 1) & 0xffff;
    }
  }

  return `${crcInput}${crc.toString(16).toUpperCase().padStart(4, '0')}`;
}

function formatCardNumber(value: string) {
  return value.match(/.{1,4}/g)?.join(' ') ?? '';
}

function formatPostalCode(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return digits.length > 5
    ? `${digits.slice(0, 5)}-${digits.slice(5)}`
    : digits;
}

function formatDeliveryAddress(address: DeliveryAddress) {
  return [
    `${address.street.trim()}, ${address.number.trim()}`,
    address.complement.trim(),
    address.neighborhood.trim(),
    address.city.trim(),
    `${address.state.trim().toUpperCase()} - CEP ${address.postalCode}`,
  ].join(', ');
}

export default function CheckoutScreen({
  cart,
  customerName,
  initialDeliveryAddress,
  savedAddresses,
  onBack,
  onSaveAddress,
  onSubmitOrder,
  onComplete,
}: Props) {
  const prefilledAddress =
    initialDeliveryAddress ?? savedAddresses[0]?.details;
  const prefilledSavedAddress = savedAddresses.find(
    (savedAddress) =>
      prefilledAddress &&
      formatDeliveryAddress(savedAddress.details) ===
        formatDeliveryAddress(prefilledAddress)
  );
  const [checkoutStep, setCheckoutStep] = useState<'address' | 'payment'>(
    'address'
  );
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethod | null>(null);

  const [cardholder, setCardholder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiration, setExpiration] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const [street, setStreet] = useState(prefilledAddress?.street ?? '');
  const [streetNumber, setStreetNumber] = useState(
    prefilledAddress?.number ?? ''
  );
  const [complement, setComplement] = useState(
    prefilledAddress?.complement ?? ''
  );
  const [neighborhood, setNeighborhood] = useState(
    prefilledAddress?.neighborhood ?? ''
  );
  const [city, setCity] = useState(prefilledAddress?.city ?? '');
  const [state, setState] = useState(prefilledAddress?.state ?? '');
  const [postalCode, setPostalCode] = useState(
    prefilledAddress?.postalCode ?? ''
  );
  const [addressLabel, setAddressLabel] = useState(
    prefilledSavedAddress?.label ?? ''
  );
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    prefilledSavedAddress?.id ?? null
  );
  const [error, setError] = useState('');
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const subtotal = cart.reduce(
    (sum, item) => sum + item.book.price * item.quantity,
    0
  );
  const total = subtotal + DEMO_SHIPPING_FEE;
  const deliveryAddressDetails: DeliveryAddress = {
    street,
    number: streetNumber,
    complement,
    neighborhood,
    city,
    state,
    postalCode,
  };
  const formattedDeliveryAddress = formatDeliveryAddress(
    deliveryAddressDetails
  );

  const pixPayload = createDemoPixPayload(total);

  const validateDeliveryAddress = () => {
    const missingAddressFields = [
      !street.trim() && 'rua',
      !streetNumber.trim() && 'número',
      !neighborhood.trim() && 'bairro',
      !city.trim() && 'cidade',
      state.trim().length !== 2 && 'estado (UF com 2 letras)',
    ].filter((field): field is string => Boolean(field));

    if (missingAddressFields.length > 0) {
      setError(`Informe ${missingAddressFields.join(', ')} para a entrega.`);
      return false;
    }

    if (postalCode.replace(/\D/g, '').length !== 8) {
      setError('Informe um CEP válido com 8 números.');
      return false;
    }

    setError('');
    return true;
  };

  const handleContinueToPayment = async () => {
    if (!validateDeliveryAddress()) {
      return;
    }

    const label = addressLabel.trim() || `Endereço ${savedAddresses.length + 1}`;
    const normalizedAddress = {
      street: street.trim(),
      number: streetNumber.trim(),
      complement: complement.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim(),
      state: state.trim().toUpperCase(),
      postalCode,
    };

    try {
      await onSaveAddress(label, normalizedAddress);
      setAddressLabel(label);
      setError('');
      setCheckoutStep('payment');
    } catch (saveError) {
      console.warn('Não foi possível salvar o endereço.', saveError);
      setError('Não foi possível salvar o endereço. Tente novamente.');
    }
  };

  const handleSelectAddress = (savedAddress: SavedDeliveryAddress) => {
    setSelectedAddressId(savedAddress.id);
    setAddressLabel(savedAddress.label);
    setStreet(savedAddress.details.street);
    setStreetNumber(savedAddress.details.number);
    setComplement(savedAddress.details.complement);
    setNeighborhood(savedAddress.details.neighborhood);
    setCity(savedAddress.details.city);
    setState(savedAddress.details.state);
    setPostalCode(savedAddress.details.postalCode);
    setError('');
  };

  const handleStartNewAddress = () => {
    setSelectedAddressId(null);
    setAddressLabel('');
    setStreet('');
    setStreetNumber('');
    setComplement('');
    setNeighborhood('');
    setCity('');
    setState('');
    setPostalCode('');
    setError('');
  };

  const handleConfirm = async () => {
    if (!selectedMethod || isSubmitting) {
      return;
    }

    if (selectedMethod !== 'Pix') {
      const month = Number(expiration.slice(0, 2));
      const cardDigits = cardNumber.replace(/\D/g, '');
      const invalidFields: string[] = [];

      if (!cardholder.trim()) {
        invalidFields.push('nome');
      }

      if (cardDigits.length !== 16) {
        invalidFields.push('número do cartão (16 dígitos)');
      }

      if (
        !/^\d{2}\/\d{2}$/.test(expiration) ||
        month < 1 ||
        month > 12
      ) {
        invalidFields.push('validade (MM/AA, mês de 01 a 12)');
      }

      if (!/^\d{3,4}$/.test(securityCode)) {
        invalidFields.push('CVV (3 ou 4 dígitos)');
      }

      if (invalidFields.length > 0) {
        setError(`Confira: ${invalidFields.join(', ')}.`);
        return;
      }
    }

    setError('');
    setIsSubmitting(true);

    try {
      await onSubmitOrder({
        customerName,
        items: cart.map(({ book, quantity }) => ({
          title: book.title,
          quantity,
          unitPrice: book.price,
        })),
        deliveryAddress: formattedDeliveryAddress,
        deliveryAddressDetails: {
          street: street.trim(),
          number: streetNumber.trim(),
          complement: complement.trim(),
          neighborhood: neighborhood.trim(),
          city: city.trim(),
          state: state.trim().toUpperCase(),
          postalCode,
        },
        paymentMethod: selectedMethod,
        subtotal,
        shippingFee: DEMO_SHIPPING_FEE,
        total,
      });

      setCardholder('');
      setCardNumber('');
      setExpiration('');
      setSecurityCode('');
      setOrderConfirmed(true);
    } catch (submitError) {
      console.warn('Não foi possível registrar o pedido.', submitError);
      setError('Não foi possível registrar o pedido. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {/* CABEÇALHO */}
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              if (checkoutStep === 'payment') {
                setError('');
                setCheckoutStep('address');
                return;
              }

              onBack();
            }}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={
              checkoutStep === 'payment'
                ? 'Voltar para o endereço'
                : 'Voltar para o carrinho'
            }
          >
            <Text style={styles.backText}>‹</Text>
          </Pressable>

          <Text style={styles.headerTitle}>
            {orderConfirmed
              ? 'Pedido confirmado'
              : checkoutStep === 'address'
                ? 'Endereço de entrega'
                : 'Pagamento'}
          </Text>

          <View style={styles.headerSpacer} />
        </View>

        {orderConfirmed ? (
          // CONFIRMAÇÃO
          <View
            style={styles.confirmationCard}
            accessibilityRole="summary"
          >
            <Text style={styles.confirmationEmoji}>✓</Text>

            <Text style={styles.confirmationTitle}>
              Pedido registrado!
            </Text>

            <Text style={styles.confirmationText}>
              Forma escolhida: {selectedMethod}. Esta é uma confirmação
              demonstrativa. Entrega em: {formattedDeliveryAddress}. O frete
              demonstrativo de {formatPrice(DEMO_SHIPPING_FEE)} está incluído
              no total. Nenhum pagamento foi realizado.
            </Text>

            <Pressable
              onPress={onComplete}
              style={styles.primaryButton}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                Voltar para a biblioteca
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {checkoutStep === 'payment' && (
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Resumo do pedido</Text>
                {cart.map(({ book, quantity }) => (
                  <View key={book.id} style={styles.summaryLine}>
                    <Text style={styles.summaryItem} numberOfLines={1}>
                      {book.title} × {quantity}
                    </Text>
                    <Text style={styles.summaryPrice}>
                      {formatPrice(book.price * quantity)}
                    </Text>
                  </View>
                ))}
                <View style={styles.summaryDivider} />
                <View style={styles.summaryLine}>
                  <Text style={styles.totalLabel}>Subtotal</Text>
                  <Text style={styles.summaryPrice}>
                    {formatPrice(subtotal)}
                  </Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryItem}>Frete demonstrativo</Text>
                  <Text style={styles.summaryPrice}>
                    {formatPrice(DEMO_SHIPPING_FEE)}
                  </Text>
                </View>
                <View style={styles.summaryLine}>
                  <Text style={styles.totalLabel}>Total do pedido</Text>
                  <Text style={styles.total}>{formatPrice(total)}</Text>
                </View>
              </View>
            )}

            {checkoutStep === 'address' ? (
              <View style={styles.addressCard}>
                <Text style={styles.sectionTitle}>Endereço de entrega</Text>
                <Text style={styles.description}>
                  Informe onde deseja receber o pedido.
                </Text>
                {savedAddresses.length > 0 && (
                  <View style={styles.savedAddresses}>
                    <Text style={styles.fieldLabel}>Endereços salvos</Text>
                    {savedAddresses.map((savedAddress) => {
                      const isSelected =
                        selectedAddressId === savedAddress.id;

                      return (
                        <Pressable
                          key={savedAddress.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          onPress={() => handleSelectAddress(savedAddress)}
                          style={[
                            styles.savedAddressButton,
                            isSelected && styles.savedAddressButtonSelected,
                          ]}
                        >
                          <Text style={styles.savedAddressLabel}>
                            {savedAddress.label}
                          </Text>
                          <Text style={styles.savedAddressText}>
                            {formatDeliveryAddress(savedAddress.details)}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleStartNewAddress}
                      style={styles.newAddressButton}
                    >
                      <Text style={styles.newAddressText}>
                        + Adicionar outro endereço
                      </Text>
                    </Pressable>
                  </View>
                )}
                <InputField
                  label="Nome do endereço (ex.: Casa ou Trabalho)"
                  value={addressLabel}
                  onChangeText={(value) => {
                    setAddressLabel(value);
                  }}
                  placeholder="Casa"
                  autoCapitalize="words"
                />
                <View style={styles.cardRow}>
                  <View style={styles.cardRowField}>
                    <InputField
                      label="Rua"
                      value={street}
                      onChangeText={(value) => {
                        setStreet(value);
                        setError('');
                        setSelectedAddressId(null);
                      }}
                      placeholder="Nome da rua"
                      autoCapitalize="words"
                      autoComplete="street-address"
                    />
                  </View>
                  <View style={styles.cardRowField}>
                    <InputField
                      label="Número"
                      value={streetNumber}
                      onChangeText={(value) => {
                        setStreetNumber(value);
                        setError('');
                        setSelectedAddressId(null);
                      }}
                      placeholder="Nº"
                      maxLength={10}
                    />
                  </View>
                </View>
                <InputField
                  label="Complemento (opcional)"
                  value={complement}
                  onChangeText={(value) => {
                    setComplement(value);
                    setSelectedAddressId(null);
                  }}
                  placeholder="Apartamento, bloco, referência"
                  autoCapitalize="words"
                />
                <InputField
                  label="Bairro"
                  value={neighborhood}
                  onChangeText={(value) => {
                    setNeighborhood(value);
                    setError('');
                    setSelectedAddressId(null);
                  }}
                  placeholder="Seu bairro"
                  autoCapitalize="words"
                />
                <View style={styles.cardRow}>
                  <View style={styles.cardRowField}>
                    <InputField
                      label="Cidade"
                      value={city}
                      onChangeText={(value) => {
                        setCity(value);
                        setError('');
                        setSelectedAddressId(null);
                      }}
                      placeholder="Sua cidade"
                      autoCapitalize="words"
                    />
                  </View>
                  <View style={styles.cardRowField}>
                    <InputField
                      label="Estado (UF)"
                      value={state}
                      onChangeText={(value) => {
                        setState(value.replace(/[^a-z]/gi, '').slice(0, 2));
                        setError('');
                        setSelectedAddressId(null);
                      }}
                      placeholder="UF"
                      maxLength={2}
                      autoCapitalize="characters"
                    />
                  </View>
                </View>
                <InputField
                  label="CEP"
                  value={postalCode}
                  onChangeText={(value) => {
                    setPostalCode(formatPostalCode(value));
                    setError('');
                    setSelectedAddressId(null);
                  }}
                  placeholder="00000-000"
                  keyboardType="number-pad"
                  maxLength={9}
                  autoComplete="postal-code"
                />
              </View>
            ) : (
              <View style={styles.addressSummaryCard}>
                <View style={styles.addressSummaryHeader}>
                  <Text style={styles.sectionTitle}>Endereço de entrega</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setError('');
                      setCheckoutStep('address');
                    }}
                  >
                    <Text style={styles.editAddressText}>Alterar</Text>
                  </Pressable>
                </View>
                <Text style={styles.addressSummaryText}>
                  {formattedDeliveryAddress}
                </Text>
              </View>
            )}

            {checkoutStep === 'address' && (
              <>
                {error ? (
                  <Text style={styles.errorText}>{error}</Text>
                ) : null}
                <Pressable
                  onPress={handleContinueToPayment}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryButtonText}>
                    Continuar para pagamento
                  </Text>
                </Pressable>
              </>
            )}

            {checkoutStep === 'payment' && (
              <>
                {/* FORMAS DE PAGAMENTO */}
                <Text style={styles.sectionTitle}>
                  Forma de pagamento
                </Text>

            <Text style={styles.description}>
              Selecione uma opção para ver os dados de pagamento.
            </Text>

            {paymentMethods.map((method) => {
              const isSelected = selectedMethod === method;

              return (
                <Pressable
                  key={method}
                  onPress={() => {
                    setSelectedMethod(method);
                    setError('');
                  }}
                  style={[
                    styles.paymentOption,
                    isSelected && styles.paymentOptionSelected,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Selecionar ${method}`}
                >
                  <View>
                    <Text style={styles.paymentTitle}>
                      {method}
                    </Text>

                    <Text style={styles.paymentDescription}>
                      {method === 'Pix'
                        ? 'QR Code demonstrativo'
                        : 'Dados do cartão demonstrativos'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.radioOuter,
                      isSelected && styles.radioOuterSelected,
                    ]}
                  >
                    {isSelected && (
                      <View style={styles.radioInner} />
                    )}
                  </View>
                </Pressable>
              );
            })}

            {/* PIX */}
            {selectedMethod === 'Pix' && (
              <View style={styles.paymentDetails}>
                <Text style={styles.detailsTitle}>
                  Pague com Pix
                </Text>

                <Text style={styles.detailsDescription}>
                  Escaneie o QR Code demonstrativo abaixo.
                </Text>

                <View style={styles.qrContainer}>
                  <QRCode
                    value={pixPayload}
                    size={208}
                    color="#29271F"
                    backgroundColor="#FFFFFF"
                    ecl="M"
                  />
                </View>

                <Text style={styles.qrDisclaimer}>
                  QR Code de exemplo, não pagável. Para receber
                  pagamentos, conecte uma chave Pix válida a um
                  provedor de pagamentos.
                </Text>
              </View>
            )}

            {/* CARTÃO */}
            {(selectedMethod === 'Cartão de débito' ||
              selectedMethod === 'Cartão de crédito') && (
              <View style={styles.paymentDetails}>
                <Text style={styles.detailsTitle}>
                  Dados do {selectedMethod.toLowerCase()}
                </Text>

                <Text style={styles.detailsDescription}>
                  Preencha os dados do cartão para continuar.
                </Text>

                <InputField
                  label="Nome no cartão"
                  value={cardholder}
                  onChangeText={setCardholder}
                  placeholder="Como aparece no cartão"
                  autoCapitalize="words"
                />

                <InputField
                  label="Número do cartão"
                  value={formatCardNumber(cardNumber)}
                  onChangeText={(value) =>
                    setCardNumber(
                      value.replace(/\D/g, '').slice(0, 16)
                    )
                  }
                  placeholder="0000 0000 0000 0000"
                  keyboardType="number-pad"
                  maxLength={19}
                />

                <View style={styles.cardRow}>
                  <View style={styles.cardRowField}>
                    <InputField
                      label="Validade"
                      value={expiration}
                      onChangeText={(value) => {
                        const digits = value
                          .replace(/\D/g, '')
                          .slice(0, 4);

                        setExpiration(
                          digits.length > 2
                            ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                            : digits
                        );
                      }}
                      placeholder="MM/AA"
                      keyboardType="number-pad"
                      maxLength={5}
                    />
                  </View>

                  <View style={styles.cardRowField}>
                    <InputField
                      label="CVV"
                      value={securityCode}
                      onChangeText={(value) =>
                        setSecurityCode(
                          value.replace(/\D/g, '').slice(0, 4)
                        )
                      }
                      placeholder="123"
                      keyboardType="number-pad"
                      maxLength={4}
                      secureTextEntry
                    />
                  </View>
                </View>

                <Text style={styles.cardDisclaimer}>
                  Os dados são usados somente nesta tela e apagados
                  ao confirmar. Nenhuma cobrança será feita.
                </Text>
              </View>
            )}

            {/* ERROS */}
            {error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}

            {/* BOTÃO CONFIRMAR */}
            <Pressable
              onPress={handleConfirm}
              disabled={!selectedMethod || isSubmitting}
              style={({ pressed }) => [
                styles.primaryButton,
                (!selectedMethod || isSubmitting) &&
                  styles.primaryButtonDisabled,
                pressed && selectedMethod && !isSubmitting && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{
                disabled: !selectedMethod || isSubmitting,
              }}
            >
              <Text style={styles.primaryButtonText}>
                {isSubmitting
                  ? 'Registrando pedido...'
                  : selectedMethod
                  ? 'Confirmar pedido'
                  : 'Escolha uma forma de pagamento'}
              </Text>
            </Pressable>

            <Text style={styles.footerNote}>
              Ambiente de demonstração: nenhum pagamento será cobrado.
              Dados do cartão não são enviados nem armazenados.
            </Text>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ESTILOS
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFF9E9',
  },

  content: {
    padding: 22,
    paddingTop: 48,
    paddingBottom: 36,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },

  backButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEE5D2',
    alignItems: 'center',
    justifyContent: 'center',
  },

  backText: {
    color: '#29271F',
    fontSize: 34,
    lineHeight: 38,
    marginTop: -4,
  },

  headerTitle: {
    color: '#29271F',
    fontSize: 18,
    fontWeight: '800',
  },

  headerSpacer: {
    width: 43,
  },

  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 17,
    marginBottom: 23,
  },

  addressCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 17,
    marginBottom: 18,
  },

  savedAddresses: {
    marginBottom: 14,
  },

  savedAddressButton: {
    backgroundColor: '#FFFCF5',
    borderWidth: 1,
    borderColor: '#EAE3D4',
    borderRadius: 12,
    padding: 11,
    marginTop: 7,
  },

  savedAddressButtonSelected: {
    borderColor: '#98771D',
    backgroundColor: '#FFF8E3',
  },

  savedAddressLabel: {
    color: '#29271F',
    fontSize: 12,
    fontWeight: '800',
  },

  savedAddressText: {
    color: '#817D72',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },

  newAddressButton: {
    alignSelf: 'flex-start',
    paddingVertical: 9,
  },

  newAddressText: {
    color: '#8A6A17',
    fontSize: 12,
    fontWeight: '800',
  },

  addressSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 17,
    marginBottom: 23,
  },

  addressSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  editAddressText: {
    color: '#8A6A17',
    fontSize: 12,
    fontWeight: '800',
  },

  addressSummaryText: {
    color: '#625D51',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 9,
  },

  summaryLabel: {
    color: '#817D72',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },

  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 7,
  },

  summaryItem: {
    color: '#625D51',
    fontSize: 12,
    flex: 1,
    marginRight: 10,
  },

  summaryPrice: {
    color: '#625D51',
    fontSize: 12,
  },

  summaryDivider: {
    height: 1,
    backgroundColor: '#EEE8DA',
    marginTop: 13,
  },

  totalLabel: {
    color: '#29271F',
    fontSize: 14,
    fontWeight: '800',
  },

  total: {
    color: '#29271F',
    fontSize: 18,
    fontWeight: '900',
  },

  sectionTitle: {
    color: '#29271F',
    fontSize: 18,
    fontWeight: '800',
  },

  description: {
    color: '#817D72',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 5,
    marginBottom: 12,
  },

  paymentOption: {
    minHeight: 65,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 11,
    marginBottom: 8,
  },

  paymentOptionSelected: {
    borderColor: '#98771D',
    backgroundColor: '#FFFCF2',
  },

  paymentTitle: {
    color: '#29271F',
    fontSize: 14,
    fontWeight: '700',
  },

  paymentDescription: {
    color: '#817D72',
    fontSize: 11,
    marginTop: 4,
  },

  radioOuter: {
    width: 21,
    height: 21,
    borderWidth: 1.5,
    borderColor: '#B8B1A2',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  radioOuterSelected: {
    borderColor: '#98771D',
  },

  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#98771D',
  },

  paymentDetails: {
    backgroundColor: '#FFFCF5',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 17,
    marginTop: 10,
    marginBottom: 16,
  },

  detailsTitle: {
    color: '#29271F',
    fontSize: 16,
    fontWeight: '800',
  },

  detailsDescription: {
    color: '#817D72',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
    marginBottom: 15,
  },

  qrContainer: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    marginVertical: 7,
  },

  qrDisclaimer: {
    color: '#817D72',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 9,
  },

  fieldGroup: {
    marginBottom: 13,
  },

  fieldLabel: {
    color: '#625D51',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },

  input: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE3D4',
    borderRadius: 12,
    paddingHorizontal: 13,
    color: '#29271F',
    fontSize: 14,
  },

  cardRow: {
    flexDirection: 'row',
    gap: 12,
  },

  cardRowField: {
    flex: 1,
  },

  cardDisclaimer: {
    color: '#817D72',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 1,
  },

  errorText: {
    color: '#A73E32',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },

  primaryButton: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: '#F1C43F',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    marginTop: 8,
  },

  primaryButtonDisabled: {
    backgroundColor: '#E8E2D4',
  },

  primaryButtonText: {
    color: '#29271F',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },

  footerNote: {
    color: '#938B7A',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 12,
  },

  confirmationCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 20,
    padding: 23,
    marginTop: 28,
  },

  confirmationEmoji: {
    width: 48,
    height: 48,
    overflow: 'hidden',
    backgroundColor: '#EAF3E4',
    borderRadius: 24,
    color: '#38532E',
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 48,
    textAlign: 'center',
  },

  confirmationTitle: {
    color: '#29271F',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 13,
  },

  confirmationText: {
    color: '#696456',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 13,
  },

  pressed: {
    opacity: 0.8,
  },
});
