import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";
// Use the ESM build: Vite 8's CJS interop hands back `{ default }` for lib/storage,
// which breaks persistStore with "storage.getItem is not a function".
import storage from "redux-persist/es/storage";
import authReducer from "./authSlice";
import shopReducer from "./shopSlice";
import { initializeAuthStoreSync } from "../lib/authStoreSync";

// Persist configuration
const persistConfig = {
  key: "root",
  storage,
  whitelist: ["auth", "shop"], // Persist auth and shop selection state
  transforms: [],
};

// Root reducer
const rootReducer = combineReducers({
  auth: authReducer,
  shop: shopReducer,
});

// Persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// Configure store
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["persist/PERSIST", "persist/REHYDRATE"],
      },
    }),
  devTools: process.env.NODE_ENV !== "production",
});

// Initialize auth store sync
initializeAuthStoreSync(store);

// Create persistor
export const persistor = persistStore(store);

// Types
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Typed hooks
import { useDispatch, useSelector, TypedUseSelectorHook } from "react-redux";

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
