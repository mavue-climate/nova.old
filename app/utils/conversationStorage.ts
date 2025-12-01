import * as SecureStore from 'expo-secure-store';

const CONVERSATION_ID_KEY = 'nova_conversation_id';

export const getConversationId = async (): Promise<string> => {
  try {
    let conversationId = await SecureStore.getItemAsync(CONVERSATION_ID_KEY);

    if (!conversationId) {
      // Generate new UUID if none exists
      conversationId = generateUUID();
      await SecureStore.setItemAsync(CONVERSATION_ID_KEY, conversationId);
      console.log('Generated new conversation ID:', conversationId);
    }

    return conversationId;
  } catch (error) {
    console.error('Error getting conversation ID:', error);
    // Fallback to generated UUID if storage fails
    const fallbackId = generateUUID();
    console.log('Using fallback conversation ID:', fallbackId);
    return fallbackId;
  }
};

export const clearConversationId = async (): Promise<void> => {
  try {
    await SecureStore.deleteItemAsync(CONVERSATION_ID_KEY);
    console.log('Conversation ID cleared');
  } catch (error) {
    console.error('Error clearing conversation ID:', error);
  }
};

// Simple UUID v4 generator
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
