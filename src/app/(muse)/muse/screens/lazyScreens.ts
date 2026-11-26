/** Code-split screen components for the Muse app shell, loaded on demand by page.tsx. */
import React from "react";

export const DiscoverScreen = React.lazy(() => import("./DiscoverScreen").then(m => ({ default: m.DiscoverScreen })));
export const FeedScreen = React.lazy(() => import("./FeedScreen").then(m => ({ default: m.FeedScreen })));
export const MusesScreen = React.lazy(() => import("./MusesScreen").then(m => ({ default: m.MusesScreen })));
export const ChatScreen = React.lazy(() => import("./ChatScreen").then(m => ({ default: m.ChatScreen })));
export const CollabScreen = React.lazy(() => import("./CollabScreen").then(m => ({ default: m.CollabScreen })));
export const CommunityScreen = React.lazy(() => import("./CommunityScreen").then(m => ({ default: m.CommunityScreen })));
export const SessionsScreen = React.lazy(() => import("./SessionsScreen").then(m => ({ default: m.SessionsScreen })));
export const StudiosScreen = React.lazy(() => import("./StudiosScreen").then(m => ({ default: m.StudiosScreen })));
export const NetworkScreen = React.lazy(() => import("./NetworkScreen").then(m => ({ default: m.NetworkScreen })));
export const ProfileScreen = React.lazy(() => import("./ProfileScreen").then(m => ({ default: m.ProfileScreen })));
export const SettingsScreen = React.lazy(() => import("./SettingsScreen").then(m => ({ default: m.SettingsScreen })));
export const PortfolioScreen = React.lazy(() => import("./PortfolioScreen").then(m => ({ default: m.PortfolioScreen })));
export const BtsScreen = React.lazy(() => import("./BtsScreen").then(m => ({ default: m.BtsScreen })));
export const CodexScreen = React.lazy(() => import("./CodexScreen").then(m => ({ default: m.CodexScreen })));
export const SubscriptionScreen = React.lazy(() => import("./SubscriptionScreen").then(m => ({ default: m.SubscriptionScreen })));
export const AnalyticsScreen = React.lazy(() => import("./AnalyticsScreen").then(m => ({ default: m.AnalyticsScreen })));
export const MatchGuideScreen = React.lazy(() => import("./MatchGuideScreen").then(m => ({ default: m.MatchGuideScreen })));
export const PublicProfileScreen = React.lazy(() => import("./PublicProfileScreen").then(m => ({ default: m.PublicProfileScreen })));

