import React, { useMemo, useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { createGlobalStyle, keyframes } from 'styled-components';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from './auth/AuthContext';

// Lazy load icons
const FiFileText = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiFileText })));
const FiList = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiList })));
const FiArrowRight = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiArrowRight })));
const FiTrendingUp = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiTrendingUp })));
const FiClipboard = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiClipboard })));
const FiPrinter = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiPrinter })));
const FiScissors = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiScissors })));
const FiStar = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiStar })));
const FiX = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiX })));
const FiShoppingCart = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiShoppingCart })));
const FiLayers = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiLayers })));
const FiBox = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiBox })));
const FiPackage = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiPackage })));
const FiTag = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiTag })));
const FiGrid = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiGrid })));
const FiSearch = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiSearch })));
const FiEdit = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiEdit })));
const FiZap = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiZap })));
const FiRefreshCw = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiRefreshCw })));
const FiPlus = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiPlus })));
const FiCommand = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiCommand })));
const FiActivity = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiActivity })));

// Department Color System
const DEPARTMENT_COLORS = {
  Orders: {
    primary: '#3b82f6',
    dark: '#1d4ed8',
    gradient: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
    softBg: 'rgba(59, 130, 246, 0.08)',
    border: 'rgba(59, 130, 246, 0.22)',
    tagBg: '#eff6ff',
    tagText: '#1d4ed8',
    glow: 'rgba(59, 130, 246, 0.25)',
  },
  Cutting: {
    primary: '#06b6d4',
    dark: '#0369a1',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)',
    softBg: 'rgba(6, 182, 212, 0.08)',
    border: 'rgba(6, 182, 212, 0.24)',
    tagBg: '#ecfeff',
    tagText: '#0e7490',
    glow: 'rgba(6, 182, 212, 0.25)',
  },
  Embroidery: {
    primary: '#8b5cf6',
    dark: '#6d28d9',
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
    softBg: 'rgba(139, 92, 246, 0.08)',
    border: 'rgba(139, 92, 246, 0.24)',
    tagBg: '#f5f3ff',
    tagText: '#6d28d9',
    glow: 'rgba(139, 92, 246, 0.25)',
  },
  Printing: {
    primary: '#f97316',
    dark: '#c2410c',
    gradient: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
    softBg: 'rgba(249, 115, 22, 0.08)',
    border: 'rgba(249, 115, 22, 0.24)',
    tagBg: '#fff7ed',
    tagText: '#c2410c',
    glow: 'rgba(249, 115, 22, 0.25)',
  },
  Documents: {
    primary: '#64748b',
    dark: '#334155',
    gradient: 'linear-gradient(135deg, #475569 0%, #64748b 100%)',
    softBg: 'rgba(100, 116, 139, 0.08)',
    border: 'rgba(100, 116, 139, 0.22)',
    tagBg: '#f1f5f9',
    tagText: '#334155',
    glow: 'rgba(100, 116, 139, 0.2)',
  },
  Logistics: {
    primary: '#10b981',
    dark: '#047857',
    gradient: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
    softBg: 'rgba(16, 185, 129, 0.08)',
    border: 'rgba(16, 185, 129, 0.24)',
    tagBg: '#ecfdf5',
    tagText: '#047857',
    glow: 'rgba(16, 185, 129, 0.25)',
  },
};

const getDept = (category) => DEPARTMENT_COLORS[category] || DEPARTMENT_COLORS.Orders;

const PIPELINE_STAGES = [
  { id: 'sales_planning', label: 'Sales & Planning', step: '01', color: '#2563eb', gradient: 'linear-gradient(135deg, #2563eb, #4f46e5)', icon: 'FiShoppingCart', dept: 'Orders' },
  { id: 'material_cutting', label: 'Material & Cutting', step: '02', color: '#0284c7', gradient: 'linear-gradient(135deg, #0284c7, #06b6d4)', icon: 'FiScissors', dept: 'Cutting' },
  { id: 'embellish_processing', label: 'Embellishments', step: '03', color: '#7c3aed', gradient: 'linear-gradient(135deg, #7c3aed, #a855f7)', icon: 'FiBox', dept: 'Embroidery' },
  { id: 'logistics_reference', label: 'Logistics & Docs', step: '04', color: '#059669', gradient: 'linear-gradient(135deg, #059669, #10b981)', icon: 'FiPackage', dept: 'Logistics' }
];

const getCardStage = (cardId) => {
  if ([1, 2, 3, 16, 17, 18, 22].includes(cardId)) return 'sales_planning';
  if ([4, 6, 7, 8, 11, 12, 23, 25, 26].includes(cardId)) return 'material_cutting';
  if ([9, 10, 13, 14, 19, 21].includes(cardId)) return 'embellish_processing';
  return 'logistics_reference';
};

const getPriorityStyles = (priority) => {
  const styles = {
    critical: {
      color: '#e11d48',
      bgColor: '#fff1f2',
      borderColor: '#fecdd3',
      label: 'CRITICAL',
      pulse: true,
    },
    high: {
      color: '#d97706',
      bgColor: '#fffbeb',
      borderColor: '#fde68a',
      label: 'HIGH',
      pulse: false,
    },
    medium: {
      color: '#2563eb',
      bgColor: '#eff6ff',
      borderColor: '#bfdbfe',
      label: 'MEDIUM',
      pulse: false,
    },
    low: {
      color: '#059669',
      bgColor: '#ecfdf5',
      borderColor: '#a7f3d0',
      label: 'LOW',
      pulse: false,
    },
  };
  return styles[priority] || { color: '#475569', bgColor: '#f8fafc', borderColor: '#e2e8f0', label: 'NORMAL', pulse: false };
};

// Card Data (All routes and IDs preserved)
const CARDS = [
  { id: 1, icon: 'FiFileText', title: 'Sales Order Form', description: 'Create and manage customer sales orders', path: '/sales-order', category: 'Orders', priority: 'high', stats: '24 today', trend: '+12%' },
  { id: 2, icon: 'FiList', title: 'Order Tracking', description: 'Monitor production status in real-time', path: '/sales-data', category: 'Orders', priority: 'medium', stats: '12 pending', trend: '+5%' },
  { id: 3, icon: 'FiGrid', title: 'All Orders', description: 'Complete order management system', path: '/all-order-details', category: 'Orders', priority: 'low', stats: '156 total', trend: '-3%' },
  { id: 7, icon: 'FiClipboard', title: 'Cutting Job Order', description: 'Create cutting job orders with precision', path: '/job-order-form', category: 'Cutting', priority: 'high', stats: '5 today', trend: '+8%' },
  { id: 8, icon: 'FiList', title: 'All Cutting Jobs', description: 'Manage all cutting orders efficiently', path: '/all-job-orders', category: 'Cutting', priority: 'medium', stats: '42 active', trend: '+2%' },
  { id: 25, icon: 'FiActivity', title: 'Ambulance Lot', description: 'Super Urgent priority lots requiring immediate action', path: '/ambulance-lots', category: 'Cutting', priority: 'critical', stats: 'Super Urgent', trend: 'Priority' },
  { id: 26, icon: 'FiZap', title: 'Mid-Process Urgent', description: 'Convert running lots to Super Urgent (Type 2)', path: '/mid-process-urgent', category: 'Cutting', priority: 'critical', stats: 'Type 2 SOP', trend: 'Urgent' },
  { id: 24, icon: 'FiZap', title: 'Admin Panel', description: 'Centralized admin control center for all modules, users & registries', path: '/admin', category: 'Cutting', priority: 'critical', stats: 'Admin Hub', trend: 'Control', adminOnly: true },
  { id: 22, icon: 'FiEdit', title: 'Job Order Amendment', description: 'Modify cutting job orders with change tracking', path: '/job-order-amendment', category: 'Cutting', priority: 'high', stats: 'Live Edit', trend: 'Audit', adminOnly: true },
  { id: 9, icon: 'FiScissors', title: 'Embroidery Challan', description: 'Embroidery order management & issues', path: '/embroidery-challan', category: 'Embroidery', priority: 'medium', stats: '15 pending', trend: '-5%' },
  { id: 10, icon: 'FiPrinter', title: 'Printing Challan', description: 'Printing order tracking & gate passes', path: '/printing-challan', category: 'Printing', priority: 'high', stats: '8 today', trend: '+18%' },
  { id: 11, icon: 'FiScissors', title: 'Cutting Details', description: 'Cutting budget & consumption calculator', path: '/cutting-budget', category: 'Cutting', priority: 'low', stats: '3 entries', trend: '0%' },
  { id: 12, icon: 'FiPackage', title: 'Cutting Records', description: 'Historical cutting archives & log analysis', path: '/details', category: 'Cutting', priority: 'low', stats: '28 records', trend: '+15%' },
  { id: 13, icon: 'FiBox', title: 'Embroidery Pending', description: 'Pending embroidery challans & vendor status', path: '/emb-pending-challan', category: 'Embroidery', priority: 'critical', stats: '7 pending', trend: '+30%' },
  { id: 14, icon: 'FiPrinter', title: 'Printing Pending', description: 'Pending printing challans & job queue', path: '/printing-pending-challan', category: 'Printing', priority: 'high', stats: '4 pending', trend: '+22%' },
  { id: 15, icon: 'FiTag', title: 'SOP Documents', description: 'Factory standard operating procedures & manuals', path: '/sop', category: 'Documents', priority: 'low', stats: 'Updated', trend: 'New' },
  { id: 16, icon: 'FiX', title: 'Cancel Order', description: 'Cancel sales order or cutting job workflow', path: '/cancel-order', category: 'Orders', priority: 'medium', stats: '2 today', trend: '-8%' },
  { id: 20, icon: 'FiPackage', title: 'Packing Report', description: 'Dispatch and packing updates for finished goods', path: '/packing-report', category: 'Logistics', priority: 'high', stats: '9 pending', trend: '+16%' },
  { id: 21, icon: 'FiLayers', title: 'Cut-Ready Lots', description: 'Lots ready for embroidery & printing process', path: '/cut-ready-lots', category: 'Cutting', priority: 'medium', stats: 'Active', trend: '0%' },
];

const CATEGORIES = [
  { id: 'all', label: 'All Workspaces', icon: 'FiGrid', color: '#4f46e5' },
  { id: 'Orders', label: 'Orders', icon: 'FiShoppingCart', color: '#3b82f6' },
  { id: 'Cutting', label: 'Cutting', icon: 'FiScissors', color: '#06b6d4' },
  { id: 'Embroidery', label: 'Embroidery', icon: 'FiBox', color: '#8b5cf6' },
  { id: 'Printing', label: 'Printing', icon: 'FiPrinter', color: '#f97316' },
  { id: 'Logistics', label: 'Logistics', icon: 'FiPackage', color: '#10b981' },
  { id: 'Documents', label: 'Documents', icon: 'FiFileText', color: '#64748b' },
];

const iconComponents = {
  FiFileText, FiList, FiArrowRight, FiTrendingUp, FiClipboard,
  FiPrinter, FiScissors, FiStar, FiX, FiShoppingCart, FiLayers, FiBox, FiPackage,
  FiTag, FiGrid, FiSearch, FiEdit, FiZap, FiRefreshCw, FiPlus, FiCommand, FiActivity
};

const CANCEL_ROUTES = {
  sale: '/cancel-order/sales',
  job: '/cancel-order/job',
};

// Animations
const pulseLive = keyframes`
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 7px rgba(16, 185, 129, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
`;

const shimmerAnim = keyframes`
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
`;

const criticalPing = keyframes`
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(1.3); }
`;

const waveDrift = keyframes`
  0% { transform: translateX(0) translateY(0); }
  50% { transform: translateX(-25%) translateY(4px); }
  100% { transform: translateX(-50%) translateY(0); }
`;

const waveDriftReverse = keyframes`
  0% { transform: translateX(-50%) translateY(2px); }
  50% { transform: translateX(-25%) translateY(-4px); }
  100% { transform: translateX(0) translateY(2px); }
`;

const waveFloat = keyframes`
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-5px); }
`;

// Global Styles
const GlobalStyle = createGlobalStyle`
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap');

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    background-color: #f1f5f9 !important;
    color: #0f172a !important;
    overflow-x: hidden;
  }

  ::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  ::-webkit-scrollbar-track {
    background: transparent;
  }

  ::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 99px;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }
`;

const SalesDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCancelPicker, setShowCancelPicker] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'board' | 'list'
  const [priorityFilter, setPriorityFilter] = useState('all'); // 'all' | 'high' | 'favorites'
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('favoriteModulesModern');
    return saved ? JSON.parse(saved) : [1, 7, 8, 22];
  });

  useEffect(() => {
    document.title = "Command Center | MH Factory Suite";
    localStorage.setItem('favoriteModulesModern', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('dashboard-main-search');
        if (searchInput) searchInput.focus();
      }
      if (e.key === 'Escape') {
        setSearchQuery('');
        setShowCancelPicker(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const visibleCards = useMemo(
    () => CARDS.filter(c => !c.adminOnly || isAdmin),
    [isAdmin]
  );

  const categoryCounts = useMemo(() => {
    const counts = { all: visibleCards.length };
    visibleCards.forEach(card => {
      counts[card.category] = (counts[card.category] || 0) + 1;
    });
    return counts;
  }, [visibleCards]);

  const highPriorityCount = useMemo(
    () => visibleCards.filter(c => c.priority === 'critical' || c.priority === 'high').length,
    [visibleCards]
  );

  const filteredCards = useMemo(() => {
    let filtered = visibleCards;
    if (activeCategory !== 'all') {
      filtered = filtered.filter(card => card.category === activeCategory);
    }
    if (priorityFilter === 'high') {
      filtered = filtered.filter(card => card.priority === 'critical' || card.priority === 'high');
    } else if (priorityFilter === 'favorites') {
      filtered = filtered.filter(card => favorites.includes(card.id));
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(card =>
        card.title.toLowerCase().includes(query) ||
        card.description.toLowerCase().includes(query) ||
        card.category.toLowerCase().includes(query)
      );
    }
    return [...filtered].sort((a, b) => {
      const aFav = favorites.includes(a.id);
      const bFav = favorites.includes(b.id);
      if (aFav && !bFav) return -1;
      if (!aFav && bFav) return 1;
      return 0;
    });
  }, [visibleCards, activeCategory, priorityFilter, searchQuery, favorites]);

  const handleCardClick = useCallback((card) => {
    if (card.id === 16) {
      setShowCancelPicker(true);
      return;
    }
    navigate(card.path);
  }, [navigate]);

  const handlePick = useCallback((type) => {
    setShowCancelPicker(false);
    navigate(CANCEL_ROUTES[type]);
  }, [navigate]);

  const toggleFavorite = useCallback((cardId, e) => {
    e.stopPropagation();
    setFavorites(prev =>
      prev.includes(cardId) ? prev.filter(id => id !== cardId) : [...prev, cardId]
    );
  }, []);

  const renderIcon = (iconName, props = {}) => {
    const IconComponent = iconComponents[iconName];
    return IconComponent ? <IconComponent {...props} /> : null;
  };

  const favoriteCardsData = useMemo(() => {
    return visibleCards.filter(c => favorites.includes(c.id));
  }, [visibleCards, favorites]);

  const resetAllFilters = () => {
    setActiveCategory('all');
    setPriorityFilter('all');
    setSearchQuery('');
  };

  const formattedDate = useMemo(() => {
    return currentTime.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }, [currentTime]);

  const formattedTime = useMemo(() => {
    return currentTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }, [currentTime]);

  const greetingText = useMemo(() => {
    const hr = currentTime.getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 18) return 'Good Afternoon';
    return 'Good Evening';
  }, [currentTime]);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.03, delayChildren: 0.04 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 14, scale: 0.98 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { type: 'spring', stiffness: 360, damping: 26 }
    }
  };

  return (
    <>
      <GlobalStyle />
      <AppShell>
        {/* Ambient Background Mesh + Flowing Wavy Backdrop */}
        <AmbientMesh />
        <WaveBackdrop aria-hidden="true">
          <WaveTrack $duration="18s">
            <svg viewBox="0 0 1440 220" preserveAspectRatio="none">
              <path
                fill="rgba(59, 130, 246, 0.08)"
                d="M0,120 C180,190 360,50 540,115 C720,180 900,45 1080,110 C1260,175 1350,80 1440,120 L1440,220 L0,220 Z"
              />
            </svg>
            <svg viewBox="0 0 1440 220" preserveAspectRatio="none">
              <path
                fill="rgba(59, 130, 246, 0.08)"
                d="M0,120 C180,190 360,50 540,115 C720,180 900,45 1080,110 C1260,175 1350,80 1440,120 L1440,220 L0,220 Z"
              />
            </svg>
          </WaveTrack>
          <WaveTrack $duration="26s" $reverse>
            <svg viewBox="0 0 1440 220" preserveAspectRatio="none">
              <path
                fill="rgba(139, 92, 246, 0.07)"
                d="M0,145 C240,75 420,200 720,130 C1020,60 1200,190 1440,145 L1440,220 L0,220 Z"
              />
            </svg>
            <svg viewBox="0 0 1440 220" preserveAspectRatio="none">
              <path
                fill="rgba(139, 92, 246, 0.07)"
                d="M0,145 C240,75 420,200 720,130 C1020,60 1200,190 1440,145 L1440,220 L0,220 Z"
              />
            </svg>
          </WaveTrack>
        </WaveBackdrop>

        {/* Left Command Rail */}
        <CommandRail>
          <RailSection>
            <RailBrandCard>
              <CardWaveOverlay aria-hidden="true">
                <WaveTrack $duration="12s">
                  <svg viewBox="0 0 600 70" preserveAspectRatio="none">
                    <path fill="rgba(56, 189, 248, 0.14)" d="M0,35 Q75,10 150,35 T300,35 T450,35 T600,35 L600,70 L0,70 Z" />
                  </svg>
                  <svg viewBox="0 0 600 70" preserveAspectRatio="none">
                    <path fill="rgba(56, 189, 248, 0.14)" d="M0,35 Q75,10 150,35 T300,35 T450,35 T600,35 L600,70 L0,70 Z" />
                  </svg>
                </WaveTrack>
              </CardWaveOverlay>
              <LiveStatusRow>
                <LiveDot />
                <span>CLOUD SYNC ONLINE</span>
              </LiveStatusRow>
              <RailClock>{formattedTime}</RailClock>
              <RailDate>{formattedDate} • Central Dispatch</RailDate>
            </RailBrandCard>
          </RailSection>

          <RailSection>
            <RailLabel>DEPARTMENTS</RailLabel>
            <RailNavList>
              {CATEGORIES.map((category) => {
                const isActive = activeCategory === category.id && priorityFilter === 'all';
                return (
                  <RailNavItem
                    key={category.id}
                    $active={isActive}
                    $accent={category.color}
                    onClick={() => {
                      setActiveCategory(category.id);
                      setPriorityFilter('all');
                    }}
                  >
                    {isActive && (
                      <RailActiveBg
                        layoutId="railActivePill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                    <RailNavLeft>
                      <RailDot $color={category.color} $active={isActive} />
                      <span className="nav-label">{category.label}</span>
                    </RailNavLeft>
                    <RailCount $active={isActive}>
                      {categoryCounts[category.id] || 0}
                    </RailCount>
                  </RailNavItem>
                );
              })}
            </RailNavList>
          </RailSection>

          <RailSection>
            <RailLabel>QUICK FILTERS</RailLabel>
            <RailFilterRow>
              <RailFilterBtn
                $active={priorityFilter === 'high'}
                $color="#e11d48"
                onClick={() => setPriorityFilter(prev => prev === 'high' ? 'all' : 'high')}
              >
                {renderIcon('FiZap', { size: 13 })}
                <span>Urgent ({highPriorityCount})</span>
              </RailFilterBtn>
              <RailFilterBtn
                $active={priorityFilter === 'favorites'}
                $color="#d97706"
                onClick={() => setPriorityFilter(prev => prev === 'favorites' ? 'all' : 'favorites')}
              >
                {renderIcon('FiStar', { size: 13 })}
                <span>Starred ({favorites.length})</span>
              </RailFilterBtn>
            </RailFilterRow>
          </RailSection>

          {favoriteCardsData.length > 0 && (
            <RailSection style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <RailLabel>PINNED SHORTCUTS</RailLabel>
              <PinnedRailList>
                {favoriteCardsData.map((card) => {
                  const dept = getDept(card.category);
                  return (
                    <PinnedRailItem
                      key={card.id}
                      onClick={() => handleCardClick(card)}
                      title={`Open ${card.title}`}
                    >
                      <PinnedRailIcon $bg={dept.softBg} $color={dept.primary}>
                        {renderIcon(card.icon, { size: 13 })}
                      </PinnedRailIcon>
                      <PinnedRailTitle>{card.title}</PinnedRailTitle>
                      <PinnedRemoveBtn
                        onClick={(e) => toggleFavorite(card.id, e)}
                        title="Unpin"
                      >
                        {renderIcon('FiX', { size: 12 })}
                      </PinnedRemoveBtn>
                    </PinnedRailItem>
                  );
                })}
              </PinnedRailList>
            </RailSection>
          )}
        </CommandRail>

        {/* Main Workspace Canvas */}
        <MainWorkspace>
          {/* Top Command Header */}
          <TopCommandBar>
            <HeaderIntro>
              <GreetingPill>
                <span>✨</span>
                <span>MH Production OS</span>
              </GreetingPill>
              <PageHeading>
                {greetingText}, <span>Production Team</span>
              </PageHeading>
            </HeaderIntro>

            <TopControlsRow>
              {/* Spotlight Search */}
              <SpotlightSearchWrap>
                <SearchIconBox>
                  {renderIcon('FiSearch', { size: 16 })}
                </SearchIconBox>
                <SpotlightInput
                  id="dashboard-main-search"
                  type="text"
                  placeholder="Jump to module, challan, cutting job..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery ? (
                  <ClearSearchBtn onClick={() => setSearchQuery('')} title="Clear search">
                    {renderIcon('FiX', { size: 14 })}
                  </ClearSearchBtn>
                ) : (
                  <ShortcutBadge>
                    {renderIcon('FiCommand', { size: 11 })}
                    <span>K</span>
                  </ShortcutBadge>
                )}
              </SpotlightSearchWrap>

              {/* Animated Segmented View Switcher */}
              <ViewSwitcher>
                {[
                  { id: 'grid', label: 'Bento', icon: 'FiGrid' },
                  { id: 'board', label: 'Pipeline', icon: 'FiLayers' },
                  { id: 'list', label: 'Table', icon: 'FiList' },
                ].map((tab) => {
                  const active = viewMode === tab.id;
                  return (
                    <ViewTabBtn
                      key={tab.id}
                      $active={active}
                      onClick={() => setViewMode(tab.id)}
                    >
                      {active && (
                        <ViewTabIndicator
                          layoutId="viewModeIndicator"
                          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        />
                      )}
                      <span className="tab-content">
                        {renderIcon(tab.icon, { size: 14 })}
                        <span>{tab.label}</span>
                      </span>
                    </ViewTabBtn>
                  );
                })}
              </ViewSwitcher>
            </TopControlsRow>
          </TopCommandBar>

          {/* Mobile/Tablet Horizontal Department Pills (visible below 1100px) */}
          <MobileCategoryStrip>
            {CATEGORIES.map((category) => {
              const isActive = activeCategory === category.id && priorityFilter === 'all';
              return (
                <MobileCatPill
                  key={category.id}
                  $active={isActive}
                  $color={category.color}
                  onClick={() => {
                    setActiveCategory(category.id);
                    setPriorityFilter('all');
                  }}
                >
                  {renderIcon(category.icon, { size: 14 })}
                  <span>{category.label}</span>
                  <span className="count">{categoryCounts[category.id] || 0}</span>
                </MobileCatPill>
              );
            })}
          </MobileCategoryStrip>

          {/* Bento Overview Strip */}
          <BentoStrip>
            {/* Bento 1: Dark Express Action Launchpad */}
            <BentoDarkActionCard
              as={motion.div}
              whileHover={{ y: -3 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            >
              <BentoDarkGlow />
              <BentoWaveOverlay aria-hidden="true">
                <WaveTrack $duration="14s">
                  <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                    <path fill="rgba(99, 102, 241, 0.22)" d="M0,45 Q75,15 150,45 T300,45 T450,45 T600,45 L600,80 L0,80 Z" />
                  </svg>
                  <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                    <path fill="rgba(99, 102, 241, 0.22)" d="M0,45 Q75,15 150,45 T300,45 T450,45 T600,45 L600,80 L0,80 Z" />
                  </svg>
                </WaveTrack>
                <WaveTrack $duration="20s" $reverse>
                  <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                    <path fill="rgba(56, 189, 248, 0.16)" d="M0,52 Q75,28 150,52 T300,52 T450,52 T600,52 L600,80 L0,80 Z" />
                  </svg>
                  <svg viewBox="0 0 600 80" preserveAspectRatio="none">
                    <path fill="rgba(56, 189, 248, 0.16)" d="M0,52 Q75,28 150,52 T300,52 T450,52 T600,52 L600,80 L0,80 Z" />
                  </svg>
                </WaveTrack>
              </BentoWaveOverlay>
              <BentoDarkTop>
                <BentoDarkBadge>⚡ Express Launch</BentoDarkBadge>
                <BentoDarkTitle>Start New Production</BentoDarkTitle>
                <BentoDarkSub>Jump straight into order creation or cutting allocation</BentoDarkSub>
              </BentoDarkTop>
              <BentoDarkActions>
                <PrimaryLaunchBtn onClick={() => navigate('/sales-order')}>
                  {renderIcon('FiPlus', { size: 15 })}
                  <span>New Sales Order</span>
                </PrimaryLaunchBtn>
                <SecondaryLaunchBtn onClick={() => navigate('/job-order-form')}>
                  {renderIcon('FiScissors', { size: 15 })}
                  <span>New Cutting Job</span>
                </SecondaryLaunchBtn>
              </BentoDarkActions>
            </BentoDarkActionCard>

            {/* Bento 2: Total Modules & Department Mix */}
            <BentoKpiCard
              as={motion.div}
              whileHover={{ y: -3 }}
              $active={priorityFilter === 'all' && activeCategory === 'all'}
              $accent="#3b82f6"
              onClick={resetAllFilters}
            >
              <BentoKpiTop>
                <BentoIconWrap $gradient="linear-gradient(135deg, #2563eb, #4f46e5)">
                  {renderIcon('FiGrid', { size: 18, color: '#fff' })}
                </BentoIconWrap>
                <BentoTag $bg="#eff6ff" $color="#1d4ed8">Active Suite</BentoTag>
              </BentoKpiTop>
              <BentoKpiValue>{visibleCards.length}</BentoKpiValue>
              <BentoKpiLabel>Total Factory Modules</BentoKpiLabel>
              <DeptMiniBar>
                {CATEGORIES.filter(c => c.id !== 'all').map(c => (
                  <DeptBarSegment
                    key={c.id}
                    $color={c.color}
                    $flex={categoryCounts[c.id] || 1}
                    title={`${c.label}: ${categoryCounts[c.id]} modules`}
                  />
                ))}
              </DeptMiniBar>
            </BentoKpiCard>

            {/* Bento 3: High Priority Queue */}
            <BentoKpiCard
              as={motion.div}
              whileHover={{ y: -3 }}
              $active={priorityFilter === 'high'}
              $accent="#e11d48"
              onClick={() => setPriorityFilter(prev => prev === 'high' ? 'all' : 'high')}
            >
              <BentoKpiTop>
                <BentoIconWrap $gradient="linear-gradient(135deg, #e11d48, #f97316)">
                  {renderIcon('FiZap', { size: 18, color: '#fff' })}
                </BentoIconWrap>
                <BentoTag $bg="#fff1f2" $color="#be123c">Priority Focus</BentoTag>
              </BentoKpiTop>
              <BentoKpiValue>{highPriorityCount}</BentoKpiValue>
              <BentoKpiLabel>Critical & High Queues</BentoKpiLabel>
              <BentoSubHint>Click to isolate urgent workflows</BentoSubHint>
            </BentoKpiCard>

            {/* Bento 4: Starred & System Health */}
            <BentoKpiCard
              as={motion.div}
              whileHover={{ y: -3 }}
              $active={priorityFilter === 'favorites'}
              $accent="#10b981"
              onClick={() => setPriorityFilter(prev => prev === 'favorites' ? 'all' : 'favorites')}
            >
              <BentoKpiTop>
                <BentoIconWrap $gradient="linear-gradient(135deg, #059669, #10b981)">
                  {renderIcon('FiActivity', { size: 18, color: '#fff' })}
                </BentoIconWrap>
                <BentoTag $bg="#ecfdf5" $color="#047857">99.4% Uptime</BentoTag>
              </BentoKpiTop>
              <BentoKpiValue>{favorites.length}</BentoKpiValue>
              <BentoKpiLabel>Starred Shortcuts</BentoKpiLabel>
              <BentoSubHint>Click to filter pinned modules</BentoSubHint>
            </BentoKpiCard>
          </BentoStrip>

          {/* Active Section Header */}
          <WorkspaceSectionHeader>
            <SectionTitleCluster>
              <SectionTitle>
                {priorityFilter === 'favorites'
                  ? 'Starred Shortcuts'
                  : priorityFilter === 'high'
                  ? 'Critical & High Priority Queues'
                  : activeCategory === 'all'
                  ? 'All Production Workspaces'
                  : `${activeCategory} Department`}
              </SectionTitle>
              <CountBadge>{filteredCards.length} modules</CountBadge>
            </SectionTitleCluster>

            {(activeCategory !== 'all' || priorityFilter !== 'all' || searchQuery) && (
              <ResetFiltersBtn onClick={resetAllFilters}>
                {renderIcon('FiRefreshCw', { size: 13 })}
                <span>Reset Filters</span>
              </ResetFiltersBtn>
            )}
          </WorkspaceSectionHeader>

          {/* Main View Content */}
          <Suspense fallback={<LoadingSkeleton />}>
            {viewMode === 'grid' ? (
              <BentoModuleGrid
                as={motion.div}
                variants={containerVariants}
                initial="hidden"
                animate="show"
                key={`${activeCategory}-${priorityFilter}-${searchQuery}`}
              >
                <AnimatePresence mode="popLayout">
                  {filteredCards.map((card) => {
                    const pStyle = getPriorityStyles(card.priority);
                    const dept = getDept(card.category);
                    const isFav = favorites.includes(card.id);

                    return (
                      <NeoModuleCard
                        key={card.id}
                        onClick={() => handleCardClick(card)}
                        variants={itemVariants}
                        whileHover={{ y: -5, scale: 1.01 }}
                        whileTap={{ scale: 0.985 }}
                        layout
                        $deptBorder={dept.border}
                        $deptGlow={dept.glow}
                        $deptSoftBg={dept.softBg}
                      >
                        <CardRadialAura $color={dept.softBg} />
                        <ModuleCardWave className="card-wave" aria-hidden="true">
                          <WaveTrack $duration="9s">
                            <svg viewBox="0 0 600 50" preserveAspectRatio="none">
                              <path fill={dept.softBg} d="M0,28 Q75,8 150,28 T300,28 T450,28 T600,28 L600,50 L0,50 Z" />
                            </svg>
                            <svg viewBox="0 0 600 50" preserveAspectRatio="none">
                              <path fill={dept.softBg} d="M0,28 Q75,8 150,28 T300,28 T450,28 T600,28 L600,50 L0,50 Z" />
                            </svg>
                          </WaveTrack>
                        </ModuleCardWave>

                        <CardHeaderRow>
                          <CardIconBadge className="card-icon-badge" $gradient={dept.gradient} $glow={dept.glow}>
                            {renderIcon(card.icon, { size: 19, color: '#ffffff' })}
                          </CardIconBadge>

                          <CardTopActions>
                            <PriorityChip
                              $color={pStyle.color}
                              $bg={pStyle.bgColor}
                              $border={pStyle.borderColor}
                              $pulse={pStyle.pulse}
                            >
                              <span className="p-dot" />
                              {pStyle.label}
                            </PriorityChip>

                            <PinButton
                              onClick={(e) => toggleFavorite(card.id, e)}
                              $active={isFav}
                              title={isFav ? 'Unpin module' : 'Pin module'}
                            >
                              {renderIcon('FiStar', {
                                size: 15,
                                fill: isFav ? '#f59e0b' : 'none',
                                stroke: isFav ? '#f59e0b' : '#94a3b8'
                              })}
                            </PinButton>
                          </CardTopActions>
                        </CardHeaderRow>

                        <CardBody>
                          <CardDeptLabel $color={dept.primary}>{card.category}</CardDeptLabel>
                          <CardHeading>{card.title}</CardHeading>
                          <CardSubtext>{card.description}</CardSubtext>
                        </CardBody>

                        <CardBottomBar>
                          <StatPill $bg={dept.tagBg} $color={dept.tagText}>
                            <span className="stat-dot" style={{ background: dept.primary }} />
                            <span>{card.stats}</span>
                            {card.trend && <span className="trend-sep">• {card.trend}</span>}
                          </StatPill>

                          <LaunchPill className="launch-pill" $gradient={dept.gradient}>
                            <span>Open</span>
                            {renderIcon('FiArrowRight', { size: 13 })}
                          </LaunchPill>
                        </CardBottomBar>
                      </NeoModuleCard>
                    );
                  })}
                </AnimatePresence>
              </BentoModuleGrid>
            ) : viewMode === 'board' ? (
              <PipelineGrid>
                {PIPELINE_STAGES.map((stage) => {
                  const stageCards = filteredCards.filter(c => getCardStage(c.id) === stage.id);

                  return (
                    <PipelineColumn key={stage.id}>
                      <PipelineColHeader $gradient={stage.gradient}>
                        <PipelineColLeft>
                          <StageStep>{stage.step}</StageStep>
                          <StageTitle>{stage.label}</StageTitle>
                        </PipelineColLeft>
                        <StageCount>{stageCards.length}</StageCount>
                      </PipelineColHeader>

                      <PipelineColBody>
                        <AnimatePresence mode="popLayout">
                          {stageCards.map((card) => {
                            const pStyle = getPriorityStyles(card.priority);
                            const cardDept = getDept(card.category);
                            const isFav = favorites.includes(card.id);

                            return (
                              <PipelineItemCard
                                key={card.id}
                                onClick={() => handleCardClick(card)}
                                whileHover={{ y: -3, scale: 1.01 }}
                                whileTap={{ scale: 0.985 }}
                                layout
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                $accent={cardDept.primary}
                              >
                                <PipelineItemTop>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <CardIconBadge
                                      $gradient={cardDept.gradient}
                                      $glow={cardDept.glow}
                                      style={{ width: '34px', height: '34px', borderRadius: '10px' }}
                                    >
                                      {renderIcon(card.icon, { size: 15, color: '#fff' })}
                                    </CardIconBadge>
                                    <div>
                                      <PipelineItemTitle>{card.title}</PipelineItemTitle>
                                      <PipelineItemCat $color={cardDept.primary}>{card.category}</PipelineItemCat>
                                    </div>
                                  </div>

                                  <PinButton
                                    onClick={(e) => toggleFavorite(card.id, e)}
                                    $active={isFav}
                                  >
                                    {renderIcon('FiStar', {
                                      size: 14,
                                      fill: isFav ? '#f59e0b' : 'none',
                                      stroke: isFav ? '#f59e0b' : '#94a3b8'
                                    })}
                                  </PinButton>
                                </PipelineItemTop>

                                <PipelineItemDesc>{card.description}</PipelineItemDesc>

                                <PipelineItemFoot>
                                  <PriorityChip
                                    $color={pStyle.color}
                                    $bg={pStyle.bgColor}
                                    $border={pStyle.borderColor}
                                    $pulse={pStyle.pulse}
                                  >
                                    <span className="p-dot" />
                                    {pStyle.label}
                                  </PriorityChip>

                                  <MiniLaunchArrow $color={cardDept.primary} $bg={cardDept.softBg}>
                                    {renderIcon('FiArrowRight', { size: 14 })}
                                  </MiniLaunchArrow>
                                </PipelineItemFoot>
                              </PipelineItemCard>
                            );
                          })}
                        </AnimatePresence>

                        {stageCards.length === 0 && (
                          <PipelineEmpty>
                            <span>No modules in this stage</span>
                          </PipelineEmpty>
                        )}
                      </PipelineColBody>
                    </PipelineColumn>
                  );
                })}
              </PipelineGrid>
            ) : (
              <TableSurface>
                <TableScroll>
                  <DataTable>
                    <thead>
                      <tr>
                        <Th style={{ width: '28%' }}>Workspace Module</Th>
                        <Th style={{ width: '34%' }}>Description</Th>
                        <Th style={{ width: '14%' }}>Department</Th>
                        <Th style={{ width: '12%' }}>Priority</Th>
                        <Th style={{ width: '12%', textAlign: 'right' }}>Action</Th>
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence mode="popLayout">
                        {filteredCards.map((card) => {
                          const pStyle = getPriorityStyles(card.priority);
                          const cardDept = getDept(card.category);
                          const isFav = favorites.includes(card.id);

                          return (
                            <DataRow key={card.id} onClick={() => handleCardClick(card)}>
                              <Td>
                                <TableModuleWrap>
                                  <CardIconBadge
                                    $gradient={cardDept.gradient}
                                    $glow={cardDept.glow}
                                    style={{ width: '38px', height: '38px', borderRadius: '11px' }}
                                  >
                                    {renderIcon(card.icon, { size: 17, color: '#fff' })}
                                  </CardIconBadge>
                                  <div>
                                    <TableTitle>{card.title}</TableTitle>
                                    <TableMeta>{card.stats} • {card.trend}</TableMeta>
                                  </div>
                                </TableModuleWrap>
                              </Td>
                              <Td>
                                <TableDesc>{card.description}</TableDesc>
                              </Td>
                              <Td>
                                <StatPill $bg={cardDept.tagBg} $color={cardDept.tagText}>
                                  <span className="stat-dot" style={{ background: cardDept.primary }} />
                                  {card.category}
                                </StatPill>
                              </Td>
                              <Td>
                                <PriorityChip
                                  $color={pStyle.color}
                                  $bg={pStyle.bgColor}
                                  $border={pStyle.borderColor}
                                  $pulse={pStyle.pulse}
                                >
                                  <span className="p-dot" />
                                  {pStyle.label}
                                </PriorityChip>
                              </Td>
                              <Td style={{ textAlign: 'right' }}>
                                <TableActions onClick={(e) => e.stopPropagation()}>
                                  <PinButton
                                    onClick={(e) => toggleFavorite(card.id, e)}
                                    $active={isFav}
                                  >
                                    {renderIcon('FiStar', {
                                      size: 15,
                                      fill: isFav ? '#f59e0b' : 'none',
                                      stroke: isFav ? '#f59e0b' : '#94a3b8'
                                    })}
                                  </PinButton>
                                  <LaunchPill
                                    onClick={() => handleCardClick(card)}
                                    $gradient={cardDept.gradient}
                                    style={{ opacity: 1, transform: 'none' }}
                                  >
                                    <span>Open</span>
                                    {renderIcon('FiArrowRight', { size: 13 })}
                                  </LaunchPill>
                                </TableActions>
                              </Td>
                            </DataRow>
                          );
                        })}
                      </AnimatePresence>
                    </tbody>
                  </DataTable>
                </TableScroll>
              </TableSurface>
            )}
          </Suspense>

          {filteredCards.length === 0 && (
            <EmptyStateCard>
              <div className="empty-icon">🔍</div>
              <h4>No matching modules found</h4>
              <p>Try clearing your search query or switching department filters.</p>
              <button onClick={resetAllFilters}>Show All Modules</button>
            </EmptyStateCard>
          )}
        </MainWorkspace>
      </AppShell>

      {/* Cancel Order Modal */}
      <AnimatePresence>
        {showCancelPicker && (
          <ModalBackdrop
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCancelPicker(false)}
          >
            <ModalCard
              initial={{ scale: 0.94, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 16 }}
              onClick={(e) => e.stopPropagation()}
            >
              <ModalHeader>
                <div>
                  <ModalTitle>Cancel Order Workflow</ModalTitle>
                  <ModalSub>Choose which cancellation module to launch</ModalSub>
                </div>
                <ModalCloseBtn onClick={() => setShowCancelPicker(false)}>
                  {renderIcon('FiX', { size: 16 })}
                </ModalCloseBtn>
              </ModalHeader>

              <ModalBody>
                <ModalOptionList>
                  <ModalOptionItem onClick={() => handlePick('sale')}>
                    <OptionIconBox $gradient="linear-gradient(135deg, #2563eb, #4f46e5)">
                      {renderIcon('FiShoppingCart', { size: 22, color: '#ffffff' })}
                    </OptionIconBox>
                    <OptionTextWrap>
                      <OptionHeading>Sales Order Cancellation</OptionHeading>
                      <OptionSubHeading>Terminate or modify customer-facing sales orders</OptionSubHeading>
                    </OptionTextWrap>
                    <OptionArrowWrap>
                      {renderIcon('FiArrowRight', { size: 16 })}
                    </OptionArrowWrap>
                  </ModalOptionItem>

                  <ModalOptionItem onClick={() => handlePick('job')}>
                    <OptionIconBox $gradient="linear-gradient(135deg, #0284c7, #06b6d4)">
                      {renderIcon('FiLayers', { size: 22, color: '#ffffff' })}
                    </OptionIconBox>
                    <OptionTextWrap>
                      <OptionHeading>Job Order Cancellation</OptionHeading>
                      <OptionSubHeading>Halt and archive internal cutting & production lots</OptionSubHeading>
                    </OptionTextWrap>
                    <OptionArrowWrap>
                      {renderIcon('FiArrowRight', { size: 16 })}
                    </OptionArrowWrap>
                  </ModalOptionItem>
                </ModalOptionList>
              </ModalBody>
            </ModalCard>
          </ModalBackdrop>
        )}
      </AnimatePresence>
    </>
  );
};

// ==========================================
// STYLED COMPONENTS - NEW COMMAND RAIL + BENTO UI
// ==========================================

const AppShell = styled.div`
  position: relative;
  display: flex;
  min-height: calc(100vh - 64px);
  width: 100%;
  background: #f1f5f9;
  overflow-x: hidden;
`;

const AmbientMesh = styled.div`
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background:
    radial-gradient(circle at 12% 18%, rgba(59, 130, 246, 0.08) 0%, transparent 40%),
    radial-gradient(circle at 88% 12%, rgba(139, 92, 246, 0.08) 0%, transparent 40%),
    radial-gradient(circle at 70% 85%, rgba(16, 185, 129, 0.06) 0%, transparent 40%);
`;

const WaveBackdrop = styled.div`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: 220px;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
`;

const WaveTrack = styled.div`
  position: absolute;
  left: 0;
  bottom: 0;
  width: 200%;
  height: 100%;
  display: flex;
  animation: ${p => (p.$reverse ? waveDriftReverse : waveDrift)} ${p => p.$duration || '18s'} linear infinite;

  svg {
    width: 50%;
    height: 100%;
    flex-shrink: 0;
  }
`;

const CardWaveOverlay = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 56px;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
`;

const BentoWaveOverlay = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 76px;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
`;

const CommandRail = styled.aside`
  position: sticky;
  top: 0;
  height: calc(100vh - 64px);
  width: 268px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(18px);
  border-right: 1px solid rgba(226, 232, 240, 0.9);
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  z-index: 10;
  overflow-y: auto;

  @media (max-width: 1100px) {
    display: none;
  }
`;

const RailSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const RailBrandCard = styled.div`
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 16px;
  padding: 16px;
  color: #ffffff;
  box-shadow: 0 10px 25px -8px rgba(15, 23, 42, 0.35);

  > *:not(${CardWaveOverlay}) {
    position: relative;
    z-index: 1;
  }
`;

const LiveStatusRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #6ee7b7;
  margin-bottom: 10px;
`;

const LiveDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  animation: ${pulseLive} 2s infinite;
`;

const RailClock = styled.div`
  font-family: 'Space Grotesk', sans-serif;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
`;

const RailDate = styled.div`
  font-size: 12px;
  color: #94a3b8;
  margin-top: 4px;
  font-weight: 500;
`;

const RailLabel = styled.div`
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #94a3b8;
  padding: 0 8px;
`;

const RailNavList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const RailNavItem = styled.button`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
  color: ${p => (p.$active ? '#0f172a' : '#475569')};
  font-weight: ${p => (p.$active ? '700' : '600')};
  font-size: 13.5px;
  font-family: inherit;
  transition: color 0.15s ease;
  text-align: left;

  &:hover {
    color: #0f172a;
    background: ${p => (p.$active ? 'transparent' : 'rgba(241, 245, 249, 0.9)')};
  }
`;

const RailActiveBg = styled(motion.div)`
  position: absolute;
  inset: 0;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 4px 12px -2px rgba(15, 23, 42, 0.06);
  z-index: 0;
`;

const RailNavLeft = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
`;

const RailDot = styled.span`
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: ${p => p.$color};
  box-shadow: ${p => (p.$active ? `0 0 0 3px ${p.$color}28` : 'none')};
  transition: box-shadow 0.2s ease;
`;

const RailCount = styled.span`
  position: relative;
  z-index: 1;
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 99px;
  background: ${p => (p.$active ? '#0f172a' : '#f1f5f9')};
  color: ${p => (p.$active ? '#ffffff' : '#64748b')};
`;

const RailFilterRow = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
`;

const RailFilterBtn = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 10px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  border: 1px solid ${p => (p.$active ? p.$color : '#e2e8f0')};
  background: ${p => (p.$active ? p.$color : '#ffffff')};
  color: ${p => (p.$active ? '#ffffff' : '#475569')};
  transition: all 0.18s ease;

  &:hover {
    border-color: ${p => p.$color};
  }
`;

const PinnedRailList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
`;

const PinnedRailItem = styled.div`
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 11px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    border-color: #cbd5e1;
    transform: translateX(2px);
    box-shadow: 0 4px 10px rgba(15, 23, 42, 0.05);
  }
`;

const PinnedRailIcon = styled.div`
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: ${p => p.$bg};
  color: ${p => p.$color};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const PinnedRailTitle = styled.span`
  font-size: 12.5px;
  font-weight: 600;
  color: #1e293b;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const PinnedRemoveBtn = styled.button`
  border: none;
  background: transparent;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3px;
  border-radius: 6px;
  cursor: pointer;

  &:hover {
    background: #fee2e2;
    color: #ef4444;
  }
`;

const MainWorkspace = styled.main`
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  padding: 24px 28px 40px;

  @media (max-width: 768px) {
    padding: 16px 14px 32px;
  }
`;

const TopCommandBar = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
  flex-wrap: wrap;
`;

const HeaderIntro = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const GreetingPill = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(79, 70, 229, 0.1);
  color: #4338ca;
  font-size: 11.5px;
  font-weight: 700;
`;

const PageHeading = styled.h1`
  font-family: 'Space Grotesk', 'Plus Jakarta Sans', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.025em;

  span {
    background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  @media (max-width: 640px) {
    font-size: 22px;
  }
`;

const TopControlsRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const SpotlightSearchWrap = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  width: 340px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0 12px;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.04);
  transition: all 0.2s ease;

  &:focus-within {
    border-color: #3b82f6;
    box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.12);
    width: 380px;
  }

  @media (max-width: 768px) {
    width: 100%;
    flex: 1;
    &:focus-within {
      width: 100%;
    }
  }
`;

const SearchIconBox = styled.div`
  color: #64748b;
  display: flex;
  align-items: center;
  margin-right: 8px;
`;

const SpotlightInput = styled.input`
  width: 100%;
  height: 42px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13.5px;
  font-weight: 500;
  color: #0f172a;
  font-family: inherit;

  &::placeholder {
    color: #94a3b8;
  }
`;

const ClearSearchBtn = styled.button`
  border: none;
  background: #f1f5f9;
  color: #64748b;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: #e2e8f0;
    color: #0f172a;
  }
`;

const ShortcutBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px 7px;
  border-radius: 7px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #64748b;
  font-size: 11px;
  font-weight: 700;
`;

const ViewSwitcher = styled.div`
  display: inline-flex;
  align-items: center;
  background: #e2e8f0;
  padding: 4px;
  border-radius: 13px;
  gap: 2px;
`;

const ViewTabBtn = styled.button`
  position: relative;
  border: none;
  background: transparent;
  padding: 7px 14px;
  border-radius: 10px;
  cursor: pointer;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  color: ${p => (p.$active ? '#0f172a' : '#64748b')};
  transition: color 0.15s ease;

  .tab-content {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 6px;
  }
`;

const ViewTabIndicator = styled(motion.div)`
  position: absolute;
  inset: 0;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
  z-index: 0;
`;

const MobileCategoryStrip = styled.div`
  display: none;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 12px;
  margin-bottom: 12px;

  @media (max-width: 1100px) {
    display: flex;
  }
`;

const MobileCatPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 99px;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  border: 1px solid ${p => (p.$active ? p.$color : '#e2e8f0')};
  background: ${p => (p.$active ? p.$color : '#ffffff')};
  color: ${p => (p.$active ? '#ffffff' : '#475569')};

  .count {
    font-size: 11px;
    padding: 1px 7px;
    border-radius: 99px;
    background: ${p => (p.$active ? 'rgba(255,255,255,0.2)' : '#f1f5f9')};
  }
`;

const BentoStrip = styled.section`
  display: grid;
  grid-template-columns: 1.45fr 1fr 1fr 1fr;
  gap: 16px;
  margin-bottom: 26px;

  @media (max-width: 1280px) {
    grid-template-columns: 1fr 1fr;
  }

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const BentoDarkActionCard = styled.div`
  position: relative;
  overflow: hidden;
  border-radius: 20px;
  background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 65%, #312e81 100%);
  padding: 20px 22px;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  box-shadow: 0 16px 32px -12px rgba(30, 27, 75, 0.45);
`;

const BentoDarkGlow = styled.div`
  position: absolute;
  top: -50px;
  right: -40px;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(99, 102, 241, 0.45), transparent 70%);
  pointer-events: none;
`;

const BentoDarkTop = styled.div`
  position: relative;
  z-index: 1;
`;

const BentoDarkBadge = styled.span`
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.12);
  color: #c7d2fe;
  margin-bottom: 8px;
`;

const BentoDarkTitle = styled.h2`
  font-family: 'Space Grotesk', sans-serif;
  font-size: 19px;
  font-weight: 700;
  margin-bottom: 4px;
`;

const BentoDarkSub = styled.p`
  font-size: 12.5px;
  color: #cbd5e1;
  line-height: 1.4;
`;

const BentoDarkActions = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
`;

const PrimaryLaunchBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 15px;
  border-radius: 11px;
  border: none;
  background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(59, 130, 246, 0.35);
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(59, 130, 246, 0.45);
  }
`;

const SecondaryLaunchBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 15px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.16);
  }
`;

const BentoKpiCard = styled.div`
  background: #ffffff;
  border-radius: 20px;
  padding: 18px 20px;
  border: 1.5px solid ${p => (p.$active ? p.$accent : 'rgba(226, 232, 240, 0.9)')};
  box-shadow: ${p =>
    p.$active
      ? `0 12px 24px -8px ${p.$accent}30`
      : '0 4px 16px -4px rgba(15, 23, 42, 0.05)'};
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
`;

const BentoKpiTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
`;

const BentoIconWrap = styled.div`
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: ${p => p.$gradient};
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 14px rgba(15, 23, 42, 0.12);
`;

const BentoTag = styled.span`
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  background: ${p => p.$bg};
  color: ${p => p.$color};
`;

const BentoKpiValue = styled.div`
  font-family: 'Space Grotesk', sans-serif;
  font-size: 32px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.05;
  margin-bottom: 4px;
`;

const BentoKpiLabel = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: #475569;
  margin-bottom: 10px;
`;

const DeptMiniBar = styled.div`
  display: flex;
  gap: 3px;
  height: 6px;
  border-radius: 99px;
  overflow: hidden;
  background: #f1f5f9;
`;

const DeptBarSegment = styled.div`
  flex: ${p => p.$flex};
  background: ${p => p.$color};
  border-radius: 99px;
`;

const BentoSubHint = styled.div`
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 500;
`;

const WorkspaceSectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  gap: 12px;
  flex-wrap: wrap;
`;

const SectionTitleCluster = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const SectionTitle = styled.h2`
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
`;

const CountBadge = styled.span`
  font-size: 12px;
  font-weight: 700;
  padding: 4px 11px;
  border-radius: 99px;
  background: #e2e8f0;
  color: #334155;
`;

const ResetFiltersBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;

  &:hover {
    background: #f8fafc;
    border-color: #94a3b8;
  }
`;

const BentoModuleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 16px;
`;

const NeoModuleCard = styled(motion.div)`
  position: relative;
  overflow: hidden;
  background: #ffffff;
  border-radius: 20px;
  padding: 20px;
  border: 1px solid rgba(226, 232, 240, 0.95);
  box-shadow: 0 4px 16px -6px rgba(15, 23, 42, 0.06);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: ${p => p.$deptBorder};
    box-shadow: 0 18px 34px -14px ${p => p.$deptGlow};

    .launch-pill {
      opacity: 1;
      transform: translateX(0);
    }

    .card-wave {
      opacity: 1;
      transform: translateY(0);
    }

    .card-icon-badge {
      animation: ${waveFloat} 2.2s ease-in-out infinite;
    }
  }
`;

const ModuleCardWave = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 44px;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
  opacity: 0.45;
  transform: translateY(8px);
  transition: opacity 0.25s ease, transform 0.25s ease;
`;

const CardRadialAura = styled.div`
  position: absolute;
  top: -30px;
  right: -30px;
  width: 130px;
  height: 130px;
  border-radius: 50%;
  background: radial-gradient(circle, ${p => p.$color}, transparent 72%);
  pointer-events: none;
`;

const CardHeaderRow = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
`;

const CardIconBadge = styled.div`
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: ${p => p.$gradient};
  box-shadow: 0 8px 18px -4px ${p => p.$glow};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const CardTopActions = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
`;

const PriorityChip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 99px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  background: ${p => p.$bg};
  color: ${p => p.$color};
  border: 1px solid ${p => p.$border};

  .p-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: ${p => p.$color};
    animation: ${p => (p.$pulse ? criticalPing : 'none')} 1.4s infinite;
  }
`;

const PinButton = styled.button`
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: 1px solid ${p => (p.$active ? '#fde68a' : '#e2e8f0')};
  background: ${p => (p.$active ? '#fffbeb' : '#f8fafc')};
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    transform: scale(1.08);
    border-color: #fbbf24;
  }
`;

const CardBody = styled.div`
  position: relative;
  z-index: 1;
`;

const CardDeptLabel = styled.div`
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: ${p => p.$color};
  margin-bottom: 4px;
`;

const CardHeading = styled.h3`
  font-family: 'Space Grotesk', 'Plus Jakarta Sans', sans-serif;
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 5px;
`;

const CardSubtext = styled.p`
  font-size: 13px;
  color: #64748b;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const CardBottomBar = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
  gap: 8px;
`;

const StatPill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 9px;
  background: ${p => p.$bg};
  color: ${p => p.$color};
  font-size: 11.5px;
  font-weight: 700;

  .stat-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }

  .trend-sep {
    opacity: 0.75;
    font-weight: 600;
  }
`;

const LaunchPill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 99px;
  background: ${p => p.$gradient};
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 700;
  opacity: 0.88;
  transform: translateX(-2px);
  transition: all 0.18s ease;
`;

// Pipeline Board View
const PipelineGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(250px, 1fr));
  gap: 16px;
  align-items: start;

  @media (max-width: 1200px) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const PipelineColumn = styled.div`
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
`;

const PipelineColHeader = styled.div`
  background: ${p => p.$gradient};
  color: #ffffff;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const PipelineColLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 9px;
`;

const StageStep = styled.span`
  font-family: 'Space Grotesk', sans-serif;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.2);
`;

const StageTitle = styled.h4`
  font-size: 14px;
  font-weight: 700;
`;

const StageCount = styled.span`
  font-size: 12px;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.22);
`;

const PipelineColBody = styled.div`
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const PipelineItemCard = styled(motion.div)`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-left: 3px solid ${p => p.$accent};
  border-radius: 14px;
  padding: 13px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 9px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);

  &:hover {
    box-shadow: 0 10px 20px -8px rgba(15, 23, 42, 0.12);
  }
`;

const PipelineItemTop = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
`;

const PipelineItemTitle = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
`;

const PipelineItemCat = styled.div`
  font-size: 11px;
  font-weight: 700;
  color: ${p => p.$color};
`;

const PipelineItemDesc = styled.p`
  font-size: 12px;
  color: #64748b;
  line-height: 1.4;
`;

const PipelineItemFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const MiniLaunchArrow = styled.span`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: ${p => p.$bg};
  color: ${p => p.$color};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const PipelineEmpty = styled.div`
  padding: 26px 12px;
  text-align: center;
  font-size: 12.5px;
  color: #94a3b8;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
`;

// Table View
const TableSurface = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 6px 20px -6px rgba(15, 23, 42, 0.06);
`;

const TableScroll = styled.div`
  width: 100%;
  overflow-x: auto;
`;

const DataTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 720px;
`;

const Th = styled.th`
  text-align: left;
  padding: 14px 18px;
  font-size: 11.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
`;

const DataRow = styled.tr`
  cursor: pointer;
  border-bottom: 1px solid #f1f5f9;
  transition: background 0.15s ease;

  &:hover {
    background: #f8fafc;
  }

  &:last-child {
    border-bottom: none;
  }
`;

const Td = styled.td`
  padding: 14px 18px;
  vertical-align: middle;
`;

const TableModuleWrap = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const TableTitle = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
`;

const TableMeta = styled.div`
  font-size: 11.5px;
  color: #64748b;
  margin-top: 2px;
`;

const TableDesc = styled.div`
  font-size: 13px;
  color: #475569;
`;

const TableActions = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

// Empty State & Skeleton
const EmptyStateCard = styled.div`
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 20px;
  padding: 48px 24px;
  text-align: center;
  margin-top: 12px;

  .empty-icon {
    font-size: 32px;
    margin-bottom: 10px;
  }

  h4 {
    font-size: 17px;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 6px;
  }

  p {
    font-size: 13.5px;
    color: #64748b;
    margin-bottom: 16px;
  }

  button {
    padding: 9px 18px;
    border-radius: 10px;
    border: none;
    background: #2563eb;
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
`;

const LoadingSkeleton = styled.div`
  height: 220px;
  border-radius: 20px;
  background: linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%);
  background-size: 200% 100%;
  animation: ${shimmerAnim} 1.4s infinite;
`;

// Modal
const ModalBackdrop = styled(motion.div)`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 1000;
`;

const ModalCard = styled(motion.div)`
  width: 100%;
  max-width: 480px;
  background: #ffffff;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.35);
`;

const ModalHeader = styled.div`
  padding: 20px 22px;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const ModalTitle = styled.h3`
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
`;

const ModalSub = styled.p`
  font-size: 12.5px;
  color: #64748b;
  margin-top: 2px;
`;

const ModalCloseBtn = styled.button`
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: #f1f5f9;
    color: #0f172a;
  }
`;

const ModalBody = styled.div`
  padding: 18px 22px 22px;
`;

const ModalOptionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const ModalOptionItem = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  transition: all 0.16s ease;

  &:hover {
    border-color: #3b82f6;
    background: #f8fafc;
    transform: translateY(-2px);
  }
`;

const OptionIconBox = styled.div`
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: ${p => p.$gradient};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const OptionTextWrap = styled.div`
  flex: 1;
`;

const OptionHeading = styled.div`
  font-size: 14.5px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 2px;
`;

const OptionSubHeading = styled.div`
  font-size: 12px;
  color: #64748b;
`;

const OptionArrowWrap = styled.div`
  color: #94a3b8;
`;

export default SalesDashboard;
