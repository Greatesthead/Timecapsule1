#!/usr/bin/env bash
# Run from inside the generated Expo app folder. Keeps every package in one place.
set -e
npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill expo-image-picker @react-native-community/datetimepicker expo-video expo-notifications expo-device expo-constants expo-audio expo-status-bar
npx expo install react-dom react-native-web @expo/metro-runtime
npm install base64-arraybuffer tus-js-client
