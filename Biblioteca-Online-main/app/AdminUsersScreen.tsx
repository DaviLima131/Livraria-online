import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type UserAccount = {
  name: string;
  email: string;
};

type Props = {
  users: UserAccount[];
  onBack: () => void;
  onResetPassword: (name: string, password: string) => boolean;
  onDeleteUser: (name: string) => void;
};

type UserCardProps = {
  user: UserAccount;
  onResetPassword: Props['onResetPassword'];
  onDeleteUser: Props['onDeleteUser'];
};

function UserCard({
  user,
  onResetPassword,
  onDeleteUser,
}: UserCardProps) {
  const [newPassword, setNewPassword] = useState('');

  const handleResetPassword = () => {
    if (newPassword.length < 6) {
      Alert.alert(
        'Senha muito curta',
        'A nova senha deve ter pelo menos 6 caracteres.'
      );
      return;
    }

    if (onResetPassword(user.name, newPassword)) {
      setNewPassword('');
      Alert.alert('Senha redefinida', 'A nova senha foi salva.');
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Excluir usuário',
      `Deseja excluir a conta de ${user.name}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => onDeleteUser(user.name),
        },
      ]
    );
  };

  return (
    <View style={styles.userCard}>
      <Text style={styles.userName}>{user.name}</Text>

      <Text style={styles.fieldLabel}>Nome de usuário</Text>
      <Text style={styles.userDetail}>{user.name}</Text>

      <Text style={styles.fieldLabel}>E-mail</Text>
      <Text style={styles.userDetail}>{user.email}</Text>

      <View style={styles.divider} />

      <Text style={styles.fieldLabel}>Redefinir senha</Text>
      <TextInput
        style={styles.input}
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        placeholder="Nova senha (mínimo 6 caracteres)"
      />
      <Pressable
        accessibilityRole="button"
        onPress={handleResetPassword}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>Salvar nova senha</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={confirmDelete}
        style={styles.deleteButton}
      >
        <Text style={styles.deleteButtonText}>Excluir usuário</Text>
      </Pressable>
    </View>
  );
}

export default function AdminUsersScreen({
  users,
  onBack,
  onResetPassword,
  onDeleteUser,
}: Props) {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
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
        <Text style={styles.title}>Usuários</Text>
        <Text style={styles.subtitle}>
          Consulte usuários, redefina senhas ou remova contas cadastradas.
        </Text>

        {users.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nenhum usuário cadastrado</Text>
          </View>
        ) : (
          users.map((user) => (
            <UserCard
              key={user.name}
              user={user}
              onResetPassword={onResetPassword}
              onDeleteUser={onDeleteUser}
            />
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
  },
  emptyTitle: {
    color: '#29271F',
    fontSize: 16,
    fontWeight: '800',
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE5D0',
    borderRadius: 17,
    padding: 16,
    marginBottom: 14,
  },
  userName: {
    color: '#29271F',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 13,
  },
  fieldLabel: {
    color: '#625D51',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  userDetail: {
    color: '#29271F',
    fontSize: 14,
    marginBottom: 12,
  },
  input: {
    minHeight: 46,
    backgroundColor: '#FFFEFC',
    borderWidth: 1,
    borderColor: '#EAE3D4',
    borderRadius: 12,
    paddingHorizontal: 12,
    color: '#29271F',
    fontSize: 14,
    marginBottom: 12,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEE8DA',
    marginVertical: 16,
  },
  secondaryButton: {
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF8E3',
    borderWidth: 1,
    borderColor: '#D8C88C',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    color: '#735A16',
    fontSize: 13,
    fontWeight: '800',
  },
  deleteButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 9,
    paddingVertical: 10,
    marginTop: 5,
  },
  deleteButtonText: {
    color: '#A73E32',
    fontSize: 12,
    fontWeight: '800',
  },
});
