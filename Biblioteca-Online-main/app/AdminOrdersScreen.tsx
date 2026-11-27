import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { formatPrice } from './books';
import type { PurchaseOrder, PurchaseOrderStatus } from './orders';

type Props = {
  orders: PurchaseOrder[];
  onBack: () => void;
  onUpdateStatus: (
    orderId: string,
    status: PurchaseOrderStatus
  ) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
};

const statusOptions: { value: PurchaseOrderStatus; label: string }[] = [
  { value: 'received', label: 'Recebido' },
  { value: 'separating', label: 'Separando' },
  { value: 'shipped', label: 'Enviado' },
  { value: 'delivered', label: 'Entregue' },
  { value: 'cancelled', label: 'Cancelado' },
];

const statusLabels: Record<PurchaseOrderStatus, string> = {
  received: 'Recebido',
  separating: 'Separando',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
};

function formatOrderDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('pt-BR');
}

export default function AdminOrdersScreen({
  orders,
  onBack,
  onUpdateStatus,
  onDeleteOrder,
}: Props) {
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const updateStatus = async (
    orderId: string,
    status: PurchaseOrderStatus
  ) => {
    setBusyOrderId(orderId);
    try {
      await onUpdateStatus(orderId, status);
    } catch (error) {
      console.warn('Não foi possível atualizar o pedido.', error);
      Alert.alert(
        'Não foi possível atualizar',
        'O status do pedido não foi salvo. Tente novamente.'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const deleteOrder = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      await onDeleteOrder(orderId);
    } catch (error) {
      console.warn('Não foi possível excluir o pedido.', error);
      Alert.alert(
        'Não foi possível excluir',
        'O pedido não foi excluído. Tente novamente.'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const confirmDeleteOrder = (order: PurchaseOrder) => {
    Alert.alert(
      'Excluir pedido',
      `Deseja excluir o pedido de ${order.customerName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar exclusão',
          style: 'destructive',
          onPress: () => {
            void deleteOrder(order.id);
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backText}>← Voltar à biblioteca</Text>
        </Pressable>

        <Text style={styles.eyebrow}>ÁREA DO ADMINISTRADOR</Text>
        <Text style={styles.title}>Pedidos</Text>
        <Text style={styles.subtitle}>
          Endereços, itens e pagamentos selecionados pelos clientes.
        </Text>

        {orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nenhum pedido recebido</Text>
            <Text style={styles.emptyText}>
              Os pedidos concluídos aparecerão aqui.
            </Text>
          </View>
        ) : (
          orders.map((order) => (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <View style={styles.orderHeading}>
                  <Text style={styles.customerName}>
                    {order.customerName}
                  </Text>
                  <Text style={styles.orderDate}>
                    {formatOrderDate(order.createdAt)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.orderStatus,
                    order.status === 'cancelled' && styles.orderStatusCancelled,
                  ]}
                >
                  {statusLabels[order.status]}
                </Text>
              </View>

              <Text style={styles.sectionTitle}>Atualizar status</Text>
              <View style={styles.statusOptions}>
                {statusOptions.map((option) => {
                  const isSelected = order.status === option.value;
                  const isBusy = busyOrderId === order.id;

                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: isSelected,
                        disabled: isBusy,
                      }}
                      disabled={isBusy}
                      onPress={() =>
                        void updateStatus(order.id, option.value)
                      }
                      style={[
                        styles.statusOption,
                        isSelected && styles.statusOptionSelected,
                        option.value === 'cancelled' &&
                          styles.statusOptionCancelled,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusOptionText,
                          isSelected && styles.statusOptionTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.sectionTitle}>Itens do pedido</Text>
              {order.items.map((item, index) => (
                <View
                  key={`${order.id}-${index}`}
                  style={styles.detailRow}
                >
                  <Text style={styles.detailLabel}>
                    {item.title} × {item.quantity}
                  </Text>
                  <Text style={styles.detailValue}>
                    {formatPrice(item.unitPrice * item.quantity)}
                  </Text>
                </View>
              ))}

              <Text style={styles.sectionTitle}>Endereço de entrega</Text>
              <Text style={styles.address}>{order.deliveryAddress}</Text>

              <Text style={styles.sectionTitle}>Pagamento</Text>
              <Text style={styles.paymentMethod}>
                {order.paymentMethod} (demonstrativo)
              </Text>

              <View style={styles.divider} />
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Subtotal</Text>
                <Text style={styles.detailValue}>
                  {formatPrice(order.subtotal)}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Frete demonstrativo</Text>
                <Text style={styles.detailValue}>
                  {formatPrice(order.shippingFee)}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>
                  {formatPrice(order.total)}
                </Text>
              </View>

              <Text style={styles.disclaimer}>
                Nenhum dado de cartão é armazenado. Este pedido não realiza
                cobrança nem entrega real.
              </Text>

              <Pressable
                accessibilityRole="button"
                disabled={busyOrderId === order.id}
                onPress={() => confirmDeleteOrder(order)}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteButtonText}>Excluir pedido</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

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
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEE5D2',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 24,
  },
  backText: {
    color: '#29271F',
    fontSize: 13,
    fontWeight: '700',
  },
  eyebrow: {
    color: '#9A791F',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  title: {
    color: '#29271F',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 5,
  },
  subtitle: {
    color: '#817D72',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
    marginBottom: 20,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 22,
    marginTop: 10,
  },
  emptyTitle: {
    color: '#29271F',
    fontSize: 17,
    fontWeight: '800',
  },
  emptyText: {
    color: '#817D72',
    fontSize: 13,
    marginTop: 7,
    textAlign: 'center',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 16,
    marginBottom: 14,
  },
  orderHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  orderHeading: {
    flex: 1,
    marginRight: 8,
  },
  customerName: {
    color: '#29271F',
    fontSize: 17,
    fontWeight: '800',
  },
  orderDate: {
    color: '#817D72',
    fontSize: 11,
    marginTop: 4,
  },
  orderStatus: {
    color: '#38532E',
    backgroundColor: '#EAF3E4',
    borderRadius: 10,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: '800',
  },
  orderStatusCancelled: {
    color: '#A73E32',
    backgroundColor: '#FCE9E6',
  },
  statusOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  statusOption: {
    borderWidth: 1,
    borderColor: '#EAE3D4',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusOptionSelected: {
    backgroundColor: '#29271F',
    borderColor: '#29271F',
  },
  statusOptionCancelled: {
    borderColor: '#D8A39A',
  },
  statusOptionText: {
    color: '#625D51',
    fontSize: 10,
    fontWeight: '700',
  },
  statusOptionTextSelected: {
    color: '#FFFFFF',
  },
  sectionTitle: {
    color: '#29271F',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 6,
  },
  detailLabel: {
    color: '#625D51',
    flex: 1,
    fontSize: 12,
    marginRight: 10,
  },
  detailValue: {
    color: '#625D51',
    fontSize: 12,
  },
  address: {
    color: '#625D51',
    fontSize: 12,
    lineHeight: 18,
  },
  paymentMethod: {
    color: '#625D51',
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEE8DA',
    marginTop: 13,
    marginBottom: 5,
  },
  totalLabel: {
    color: '#29271F',
    fontSize: 14,
    fontWeight: '800',
  },
  totalValue: {
    color: '#29271F',
    fontSize: 15,
    fontWeight: '900',
  },
  disclaimer: {
    color: '#938B7A',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 12,
  },
  deleteButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginTop: 8,
  },
  deleteButtonText: {
    color: '#A73E32',
    fontSize: 12,
    fontWeight: '800',
  },
});
