import React, { useMemo, useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { createGlobalStyle, keyframes, css } from 'styled-components';
import { motion, AnimatePresence } from 'framer-motion';

// Lazy load icons
const FiFileText = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiFileText })));
const FiList = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiList })));
const FiArrowRight = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiArrowRight })));
const FiTrendingUp = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiTrendingUp })));
const FiUsers = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiUsers })));
const FiSettings = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiSettings })));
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
const FiClock = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiClock })));
const FiCalendar = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiCalendar })));
const FiMenu = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiMenu })));
const FiHome = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiHome })));
const FiBarChart2 = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiBarChart2 })));
const FiBell = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiBell })));
const FiSearch = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiSearch })));
const FiMoreVertical = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiMoreVertical })));
const FiActivity = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiActivity })));
const FiCheckCircle = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiCheckCircle })));
const FiAlertCircle = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiAlertCircle })));
const FiEdit = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiEdit })));
const FiZap = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiZap })));
const FiRefreshCw = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiRefreshCw })));
const FiPlus = lazy(() => import('react-icons/fi').then(mod => ({ default: mod.FiPlus })));

// Department Vibrant Color Palettes
const DEPARTMENT_COLORS = {
  Orders: {
    primary: '#2563eb',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)',
    bg: '#eff6ff',
    border: '#bfdbfe',
    tagBg: '#dbeafe',
    tagText: '#1e40af',
    glow: 'rgba(37, 99, 235, 0.28)',
    accentBar: 'linear-gradient(90deg, #2563eb, #60a5fa)',
  },
  Cutting: {
    primary: '#0284c7',
    gradient: 'linear-gradient(135deg, #0369a1 0%, #06b6d4 100%)',
    bg: '#f0f9ff',
    border: '#bae6fd',
    tagBg: '#e0f2fe',
    tagText: '#0369a1',
    glow: 'rgba(2, 132, 199, 0.28)',
    accentBar: 'linear-gradient(90deg, #0284c7, #38bdf8)',
  },
  Embroidery: {
    primary: '#7c3aed',
    gradient: 'linear-gradient(135deg, #6d28d9 0%, #a855f7 100%)',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    tagBg: '#ede9fe',
    tagText: '#6d28d9',
    glow: 'rgba(124, 58, 237, 0.28)',
    accentBar: 'linear-gradient(90deg, #7c3aed, #c084fc)',
  },
  Printing: {
    primary: '#ea580c',
    gradient: 'linear-gradient(135deg, #c2410c 0%, #fb923c 100%)',
    bg: '#fff7ed',
    border: '#fed7aa',
    tagBg: '#ffedd5',
    tagText: '#c2410c',
    glow: 'rgba(234, 88, 12, 0.28)',
    accentBar: 'linear-gradient(90deg, #ea580c, #fb923c)',
  },
  Documents: {
    primary: '#475569',
    gradient: 'linear-gradient(135deg, #334155 0%, #64748b 100%)',
    bg: '#f8fafc',
    border: '#cbd5e1',
    tagBg: '#f1f5f9',
    tagText: '#334155',
    glow: 'rgba(71, 85, 105, 0.25)',
    accentBar: 'linear-gradient(90deg, #475569, #94a3b8)',
  },
  Logistics: {
    primary: '#059669',
    gradient: 'linear-gradient(135deg, #047857 0%, #34d399 100%)',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    tagBg: '#d1fae5',
    tagText: '#047857',
    glow: 'rgba(5, 150, 105, 0.28)',
    accentBar: 'linear-gradient(90deg, #059669, #34d399)',
  },
};

const getDept = (category) => DEPARTMENT_COLORS[category] || DEPARTMENT_COLORS.Orders;

// Production Pipeline Stages Configuration
const PIPELINE_STAGES = [
  { id: 'sales_planning', label: 'Sales & Planning', color: '#1d4ed8', gradient: 'linear-gradient(135deg, #1e3a8a, #2563eb)', icon: 'FiShoppingCart', dept: 'Orders' },
  { id: 'material_cutting', label: 'Material & Cutting', color: '#0284c7', gradient: 'linear-gradient(135deg, #0369a1, #06b6d4)', icon: 'FiScissors', dept: 'Cutting' },
  { id: 'embellish_processing', label: 'Embellishments & Process', color: '#7c3aed', gradient: 'linear-gradient(135deg, #6d28d9, #9333ea)', icon: 'FiBox', dept: 'Embroidery' },
  { id: 'logistics_reference', label: 'Logistics & Reference', color: '#059669', gradient: 'linear-gradient(135deg, #047857, #10b981)', icon: 'FiPackage', dept: 'Logistics' }
];

const getCardStage = (cardId) => {
  if ([1, 2, 3, 16, 17, 18, 22].includes(cardId)) return 'sales_planning';
  if ([4, 6, 7, 8, 11, 12, 23].includes(cardId)) return 'material_cutting';
  if ([9, 10, 13, 14, 19, 21].includes(cardId)) return 'embellish_processing';
  return 'logistics_reference';
};

const getPriorityStyles = (priority) => {
  const styles = {
    critical: {
      color: '#dc2626',
      bgColor: '#fef2f2',
      borderColor: '#fecaca',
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

// Keyframe Animations
const shimmer = keyframes`
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
`;

const pulseGlow = keyframes`
  0%, 100% { opacity: 0.8; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.08); }
`;

const radarPulse = keyframes`
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(52, 211, 153, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(52, 211, 153, 0); }
`;

const floatOrb = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-15px, 15px) scale(1.08); }
`;

// Card Data
const CARDS = [
  { id: 1, icon: 'FiFileText', title: 'Sales Order Form', description: 'Create and manage customer sales orders', path: '/sales-order', category: 'Orders', priority: 'high', stats: '24 today', trend: '+12%' },
  { id: 2, icon: 'FiList', title: 'Order Tracking', description: 'Monitor production status in real-time', path: '/sales-data', category: 'Orders', priority: 'medium', stats: '12 pending', trend: '+5%' },
  { id: 3, icon: 'FiGrid', title: 'All Orders', description: 'Complete order management system', path: '/all-order-details', category: 'Orders', priority: 'low', stats: '156 total', trend: '-3%' },
  { id: 7, icon: 'FiClipboard', title: 'Cutting Job Order', description: 'Create cutting job orders with precision', path: '/job-order-form', category: 'Cutting', priority: 'high', stats: '5 today', trend: '+8%' },
  { id: 8, icon: 'FiList', title: 'All Cutting Jobs', description: 'Manage all cutting orders efficiently', path: '/all-job-orders', category: 'Cutting', priority: 'medium', stats: '42 active', trend: '+2%' },
  { id: 22, icon: 'FiEdit', title: 'Job Order Amendment', description: 'Modify cutting job orders with change tracking', path: '/job-order-amendment', category: 'Cutting', priority: 'high', stats: 'Live Edit', trend: 'Audit' },
  { id: 23, icon: 'FiEdit', title: 'Update JobOrder', description: 'Update existing cutting job order details', path: '/job-order-amendment', category: 'Cutting', priority: 'high', stats: 'Live Edit', trend: 'Update' },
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

// Category config
const CATEGORIES = [
  { id: 'all', label: 'All Modules', icon: 'FiGrid', color: '#2563eb' },
  { id: 'Orders', label: 'Orders', icon: 'FiShoppingCart', color: '#2563eb' },
  { id: 'Cutting', label: 'Cutting', icon: 'FiScissors', color: '#0284c7' },
  { id: 'Embroidery', label: 'Embroidery', icon: 'FiBox', color: '#7c3aed' },
  { id: 'Printing', label: 'Printing', icon: 'FiPrinter', color: '#ea580c' },
  { id: 'Documents', label: 'Documents', icon: 'FiFileText', color: '#475569' },
  { id: 'Logistics', label: 'Logistics', icon: 'FiPackage', color: '#059669' },
];

const iconComponents = {
  FiFileText, FiList, FiArrowRight, FiTrendingUp, FiUsers, FiSettings, FiClipboard,
  FiPrinter, FiScissors, FiStar, FiX, FiShoppingCart, FiLayers, FiBox, FiPackage,
  FiTag, FiGrid, FiClock, FiCalendar, FiMenu, FiHome, FiBarChart2, FiBell, FiSearch, FiMoreVertical,
  FiActivity, FiCheckCircle, FiAlertCircle, FiEdit, FiZap, FiRefreshCw, FiPlus
};

const CANCEL_ROUTES = {
  sale: '/cancel-order/sales',
  job: '/cancel-order/job',
};

// Global Styles Override
const GlobalStyle = createGlobalStyle`
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&display=swap');

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: 'Plus Jakarta Sans', 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
    background-color: #f8fafc !important;
    color: #0f172a !important;
    overflow-x: hidden;
  }

  ::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  ::-webkit-scrollbar-track {
    background: #f1f5f9;
  }

  ::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 10px;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }
`;

const SalesDashboard = () => {
  const navigate = useNavigate();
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
    document.title = "Executive Workspace | MH Factory Suite";
    localStorage.setItem('favoriteModulesModern', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Keyboard shortcut Ctrl+K to search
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

  // Compute category counts dynamically
  const categoryCounts = useMemo(() => {
    const counts = { all: CARDS.length };
    CARDS.forEach(card => {
      counts[card.category] = (counts[card.category] || 0) + 1;
    });
    return counts;
  }, []);

  const filteredCards = useMemo(() => {
    let filtered = CARDS;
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
    return filtered;
  }, [activeCategory, priorityFilter, searchQuery, favorites]);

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
    return CARDS.filter(c => favorites.includes(c.id));
  }, [favorites]);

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

  const greetingGreeting = useMemo(() => {
    const hr = currentTime.getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 18) return 'Good Afternoon';
    return 'Good Evening';
  }, [currentTime]);

  // Stagger animation container variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.035,
        delayChildren: 0.05,
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16, scale: 0.97 },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { type: 'spring', stiffness: 350, damping: 24 }
    }
  };

  return (
    <>
      <GlobalStyle />
      <DashboardContainer>
        {/* Full-Width Vibrant Command Hero Banner */}
        <HeroCommandBar>
          <HeroGlowOrb $top="-60px" $right="220px" $size="300px" $color="rgba(37, 99, 235, 0.35)" />
          <HeroGlowOrb $top="40px" $right="-40px" $size="320px" $color="rgba(124, 58, 237, 0.32)" />
          <HeroGlowOrb $top="-20px" $left="35%" $size="220px" $color="rgba(6, 182, 212, 0.2)" />

          <HeroLeft>
            <GreetingBadge>
              <GreetingSparkle>✨</GreetingSparkle>
              <SystemPulseDot />
              <span>MH Production Cloud Active</span>
            </GreetingBadge>

            <HeroHeadline>
              {greetingGreeting}, <span>Production Team</span>
            </HeroHeadline>
            <HeroSubline>
              <span>{formattedDate} • {formattedTime}</span>
              <span className="divider">•</span>
              <span>Central Factory Dispatch & Job Order Control</span>
            </HeroSubline>
          </HeroLeft>

          <HeroRight>
            {/* Quick Actions with Gradient Pop */}
            <QuickActionsGroup>
              <QuickActionBtn onClick={() => navigate('/sales-order')} title="Create new sales order">
                {renderIcon('FiPlus', { size: 14 })}
                <span>New Sales Order</span>
              </QuickActionBtn>
              <QuickActionBtn $secondary onClick={() => navigate('/job-order-form')} title="Create new cutting job order">
                {renderIcon('FiScissors', { size: 14 })}
                <span>New Cutting Job</span>
              </QuickActionBtn>
            </QuickActionsGroup>

            {/* Instant Search Bar */}
            <HeroSearchBar>
              <SearchIconWrap>
                {renderIcon('FiSearch', { size: 16 })}
              </SearchIconWrap>
              <HeroSearchInput
                id="dashboard-main-search"
                type="text"
                placeholder="Search modules, cutting, jobs... (Ctrl+K)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery ? (
                <ClearSearchBtn onClick={() => setSearchQuery('')} title="Clear search">
                  {renderIcon('FiX', { size: 14 })}
                </ClearSearchBtn>
              ) : (
                <KbdHint>⌘K</KbdHint>
              )}
            </HeroSearchBar>

            {/* View Mode Toggle */}
            <SegmentedToggle>
              <ToggleTab
                $active={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                title="Full-Width Grid Cards"
              >
                {renderIcon('FiGrid', { size: 14 })}
                <span>Grid</span>
              </ToggleTab>
              <ToggleTab
                $active={viewMode === 'board'}
                onClick={() => setViewMode('board')}
                title="Kanban Pipeline Board"
              >
                {renderIcon('FiLayers', { size: 14 })}
                <span>Pipeline</span>
              </ToggleTab>
              <ToggleTab
                $active={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                title="Table View"
              >
                {renderIcon('FiList', { size: 14 })}
                <span>Table</span>
              </ToggleTab>
            </SegmentedToggle>
          </HeroRight>
        </HeroCommandBar>

        {/* Executive Metric KPI Deck with Colorful Dual-Tone Themes */}
        <MetricGrid>
          <MetricCard
            $active={priorityFilter === 'all' && activeCategory === 'all'}
            onClick={resetAllFilters}
            title="Click to view all modules"
            whileHover={{ y: -5, scale: 1.012 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <MetricGlowLine $gradient="linear-gradient(90deg, #2563eb, #60a5fa)" />
            <MetricTop>
              <MetricIconBox $gradient="linear-gradient(135deg, #2563eb, #3b82f6)" $shadow="rgba(37, 99, 235, 0.35)">
                {renderIcon('FiGrid', { size: 18, color: '#ffffff' })}
              </MetricIconBox>
              <MetricPill $type="blue">Active Suite</MetricPill>
            </MetricTop>
            <MetricValue>{CARDS.length}</MetricValue>
            <MetricLabel>Total Factory Modules</MetricLabel>
          </MetricCard>

          <MetricCard
            $active={priorityFilter === 'favorites'}
            onClick={() => setPriorityFilter(prev => prev === 'favorites' ? 'all' : 'favorites')}
            title="Click to filter bookmarked modules"
            whileHover={{ y: -5, scale: 1.012 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <MetricGlowLine $gradient="linear-gradient(90deg, #d97706, #fbbf24)" />
            <MetricTop>
              <MetricIconBox $gradient="linear-gradient(135deg, #d97706, #f59e0b)" $shadow="rgba(217, 119, 6, 0.35)">
                {renderIcon('FiStar', { size: 18, fill: '#ffffff', stroke: '#ffffff' })}
              </MetricIconBox>
              <MetricPill $type="amber">Quick Pin</MetricPill>
            </MetricTop>
            <MetricValue>{favorites.length}</MetricValue>
            <MetricLabel>Starred Shortcuts</MetricLabel>
          </MetricCard>

          <MetricCard
            $active={priorityFilter === 'high'}
            onClick={() => setPriorityFilter(prev => prev === 'high' ? 'all' : 'high')}
            title="Click to filter high priority modules"
            whileHover={{ y: -5, scale: 1.012 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <MetricGlowLine $gradient="linear-gradient(90deg, #dc2626, #f87171)" />
            <MetricTop>
              <MetricIconBox $gradient="linear-gradient(135deg, #dc2626, #ef4444)" $shadow="rgba(220, 38, 38, 0.35)">
                {renderIcon('FiZap', { size: 18, color: '#ffffff' })}
              </MetricIconBox>
              <MetricPill $type="rose">Critical & High</MetricPill>
            </MetricTop>
            <MetricValue>
              {CARDS.filter(c => c.priority === 'critical' || c.priority === 'high').length}
            </MetricValue>
            <MetricLabel>High Priority Queues</MetricLabel>
          </MetricCard>

          <MetricCard
            onClick={() => navigate('/all-job-orders')}
            title="Open cutting jobs"
            whileHover={{ y: -5, scale: 1.012 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <MetricGlowLine $gradient="linear-gradient(90deg, #059669, #34d399)" />
            <MetricTop>
              <MetricIconBox $gradient="linear-gradient(135deg, #059669, #10b981)" $shadow="rgba(5, 150, 105, 0.35)">
                {renderIcon('FiTrendingUp', { size: 18, color: '#ffffff' })}
              </MetricIconBox>
              <MetricPill $type="emerald">Live Sync</MetricPill>
            </MetricTop>
            <MetricValue>99.4%</MetricValue>
            <MetricLabel>System Health Score</MetricLabel>
          </MetricCard>
        </MetricGrid>

        {/* Pinned / Starred Shortcuts Tray (Animated) */}
        {favoriteCardsData.length > 0 && priorityFilter !== 'favorites' && (
          <PinnedTrayWrapper
            as={motion.div}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <PinnedTrayHeader>
              <PinnedTrayTitle>
                <span className="star-pulse">{renderIcon('FiStar', { size: 15, fill: '#f59e0b', stroke: '#f59e0b' })}</span>
                <span>Quick Access Shortcuts</span>
              </PinnedTrayTitle>
              <PinnedCount>{favoriteCardsData.length} pinned</PinnedCount>
            </PinnedTrayHeader>
            <PinnedChipsList>
              {favoriteCardsData.map((card) => {
                const dept = getDept(card.category);
                return (
                  <PinnedChip
                    key={card.id}
                    as={motion.div}
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleCardClick(card)}
                    title={`Open ${card.title}`}
                    $borderColor={dept.border}
                  >
                    <PinnedChipIcon $bg={dept.bg} $color={dept.primary}>
                      {renderIcon(card.icon, { size: 14 })}
                    </PinnedChipIcon>
                    <PinnedChipText>{card.title}</PinnedChipText>
                    <PinnedUnstarBtn
                      onClick={(e) => toggleFavorite(card.id, e)}
                      title="Unpin shortcut"
                    >
                      {renderIcon('FiX', { size: 12 })}
                    </PinnedUnstarBtn>
                  </PinnedChip>
                );
              })}
            </PinnedChipsList>
          </PinnedTrayWrapper>
        )}

        {/* Full-Width Category Navigation Tabs with Department Colors */}
        <CategoryNavigationSection>
          <CategoryTabsContainer>
            <CategoryTabsList>
              {CATEGORIES.map((category) => {
                const isActive = activeCategory === category.id && priorityFilter === 'all';
                const dept = category.id === 'all' ? DEPARTMENT_COLORS.Orders : getDept(category.id);
                return (
                  <CategoryTabButton
                    key={category.id}
                    $active={isActive}
                    $deptColor={dept.primary}
                    $deptGradient={dept.gradient}
                    onClick={() => {
                      setActiveCategory(category.id);
                      setPriorityFilter('all');
                    }}
                  >
                    <CategoryTabIcon $active={isActive} $color={dept.primary}>
                      {renderIcon(category.icon, { size: 15 })}
                    </CategoryTabIcon>
                    <span>{category.label}</span>
                    <CategoryTabCount $active={isActive}>
                      {categoryCounts[category.id] || 0}
                    </CategoryTabCount>
                  </CategoryTabButton>
                );
              })}
            </CategoryTabsList>

            {/* Quick Priority Filter Pills */}
            <PriorityFilterGroup>
              <FilterChip
                $active={priorityFilter === 'all'}
                onClick={() => setPriorityFilter('all')}
              >
                All
              </FilterChip>
              <FilterChip
                $active={priorityFilter === 'high'}
                onClick={() => setPriorityFilter(prev => prev === 'high' ? 'all' : 'high')}
                $color="#dc2626"
              >
                🔥 High Priority
              </FilterChip>
              <FilterChip
                $active={priorityFilter === 'favorites'}
                onClick={() => setPriorityFilter(prev => prev === 'favorites' ? 'all' : 'favorites')}
                $color="#d97706"
              >
                ⭐ Starred
              </FilterChip>
            </PriorityFilterGroup>
          </CategoryTabsContainer>
        </CategoryNavigationSection>

        {/* Main Workspaces Area */}
        <ModulesSection>
          <SectionHeaderRow>
            <SectionTitleGroup>
              <SectionTitle>
                {priorityFilter === 'favorites' ? (
                  'Starred Shortcuts'
                ) : priorityFilter === 'high' ? (
                  'High Priority Queues'
                ) : activeCategory === 'all' ? (
                  'Production Workspaces'
                ) : (
                  `${activeCategory} Department`
                )}
              </SectionTitle>
              <CountPill>{filteredCards.length} modules</CountPill>
              {(activeCategory !== 'all' || priorityFilter !== 'all' || searchQuery) && (
                <ActiveFilterChip>
                  <span>Filtered</span>
                  <button onClick={resetAllFilters} title="Reset all filters">
                    {renderIcon('FiX', { size: 12 })}
                  </button>
                </ActiveFilterChip>
              )}
            </SectionTitleGroup>

            <HeaderActions>
              {(activeCategory !== 'all' || priorityFilter !== 'all' || searchQuery) && (
                <ResetButton onClick={resetAllFilters}>
                  {renderIcon('FiRefreshCw', { size: 12 })}
                  <span>Reset Filters</span>
                </ResetButton>
              )}
            </HeaderActions>
          </SectionHeaderRow>

          <Suspense fallback={<LoadingSkeleton />}>
            {viewMode === 'grid' ? (
              /* MODERN FULL-WIDTH COLOR-CODED CARD GRID WITH STAGGER ANIMATIONS */
              <ModuleGrid
                as={motion.div}
                variants={containerVariants}
                initial="hidden"
                animate="show"
                key={`${activeCategory}-${priorityFilter}-${searchQuery}`}
              >
                <AnimatePresence mode="popLayout">
                  {filteredCards
                    .sort((a, b) => {
                      const aFav = favorites.includes(a.id);
                      const bFav = favorites.includes(b.id);
                      if (aFav && !bFav) return -1;
                      if (!aFav && bFav) return 1;
                      return 0;
                    })
                    .map((card) => {
                      const pStyle = getPriorityStyles(card.priority);
                      const dept = getDept(card.category);
                      const isFav = favorites.includes(card.id);

                      return (
                        <ModuleCard
                          key={card.id}
                          onClick={() => handleCardClick(card)}
                          variants={itemVariants}
                          whileHover={{ y: -6, scale: 1.015 }}
                          whileTap={{ scale: 0.985 }}
                          layout
                          $deptColor={dept.primary}
                          $deptGlow={dept.glow}
                        >
                          <CardAccentLine $gradient={dept.accentBar} />

                          {/* Top Row: Department Icon + Priority Tag + Star Button */}
                          <CardTopRow>
                            <CardIconCircle
                              $gradient={dept.gradient}
                              $shadow={dept.glow}
                            >
                              {renderIcon(card.icon, { size: 18, color: '#ffffff' })}
                            </CardIconCircle>

                            <CardPillsGroup>
                              <PriorityTag $color={pStyle.color} $bg={pStyle.bgColor} $border={pStyle.borderColor}>
                                <span className="dot" />
                                {pStyle.label}
                              </PriorityTag>

                              <StarBtn
                                onClick={(e) => toggleFavorite(card.id, e)}
                                $active={isFav}
                                title={isFav ? "Remove bookmark" : "Bookmark module"}
                              >
                                {renderIcon('FiStar', {
                                  size: 15,
                                  fill: isFav ? '#f59e0b' : 'none',
                                  stroke: isFav ? '#f59e0b' : '#94a3b8'
                                })}
                              </StarBtn>
                            </CardPillsGroup>
                          </CardTopRow>

                          {/* Content */}
                          <CardContent>
                            <CardTitle>{card.title}</CardTitle>
                            <CardDescription>{card.description}</CardDescription>
                          </CardContent>

                          {/* Footer: Color-Coded Department Tag + Stats + Launch Arrow */}
                          <CardFooter>
                            <StatsBadgeGroup>
                              <CategoryTag $bg={dept.tagBg} $color={dept.tagText}>
                                {card.category}
                              </CategoryTag>
                              {card.stats && (
                                <MetricTag $color={dept.primary} $bg={dept.bg} $border={dept.border}>
                                  <span className="pulse-dot" style={{ background: dept.primary }} />
                                  {card.stats}
                                </MetricTag>
                              )}
                            </StatsBadgeGroup>

                            <CardLaunchButton className="launch-arrow" $hoverBg={dept.primary}>
                              {renderIcon('FiArrowRight', { size: 15 })}
                            </CardLaunchButton>
                          </CardFooter>
                        </ModuleCard>
                      );
                    })}
                </AnimatePresence>
              </ModuleGrid>
            ) : viewMode === 'board' ? (
              /* WORKFLOW PIPELINE KANBAN BOARD WITH COLOR ACCENTS */
              <BoardLayout>
                {PIPELINE_STAGES.map((stage) => {
                  const stageCards = filteredCards.filter(c => getCardStage(c.id) === stage.id);
                  const dept = getDept(stage.dept);
                  return (
                    <BoardColumn key={stage.id} $borderColor={stage.color}>
                      <ColumnHeader $borderColor={stage.color}>
                        <ColumnHeaderLeft>
                          <ColumnIconWrap $gradient={stage.gradient} $shadow={dept.glow}>
                            {renderIcon(stage.icon, { size: 15, color: '#ffffff' })}
                          </ColumnIconWrap>
                          <ColumnTitleText>{stage.label}</ColumnTitleText>
                        </ColumnHeaderLeft>
                        <ColumnBadge $color={stage.color}>{stageCards.length}</ColumnBadge>
                      </ColumnHeader>

                      <BoardColumnBody>
                        <AnimatePresence mode="popLayout">
                          {stageCards
                            .sort((a, b) => {
                              const aFav = favorites.includes(a.id);
                              const bFav = favorites.includes(b.id);
                              if (aFav && !bFav) return -1;
                              if (!aFav && bFav) return 1;
                              return 0;
                            })
                            .map((card) => {
                              const pStyle = getPriorityStyles(card.priority);
                              const cardDept = getDept(card.category);
                              const isFav = favorites.includes(card.id);

                              return (
                                <PipelineCard
                                  key={card.id}
                                  onClick={() => handleCardClick(card)}
                                  whileHover={{ y: -4, scale: 1.015 }}
                                  whileTap={{ scale: 0.985 }}
                                  layout
                                  initial={{ opacity: 0, scale: 0.96 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.96 }}
                                  transition={{ duration: 0.16 }}
                                  $deptColor={cardDept.primary}
                                  $deptGlow={cardDept.glow}
                                >
                                  <CardTopRow>
                                    <CardIconCircle
                                      $gradient={cardDept.gradient}
                                      $shadow={cardDept.glow}
                                      style={{ width: '34px', height: '34px' }}
                                    >
                                      {renderIcon(card.icon, { size: 16, color: '#ffffff' })}
                                    </CardIconCircle>

                                    <CardPillsGroup>
                                      <PriorityTag $color={pStyle.color} $bg={pStyle.bgColor} $border={pStyle.borderColor}>
                                        <span className="dot" />
                                        {pStyle.label}
                                      </PriorityTag>

                                      <StarBtn
                                        onClick={(e) => toggleFavorite(card.id, e)}
                                        $active={isFav}
                                        title={isFav ? "Remove bookmark" : "Bookmark module"}
                                      >
                                        {renderIcon('FiStar', {
                                          size: 14,
                                          fill: isFav ? '#f59e0b' : 'none',
                                          stroke: isFav ? '#f59e0b' : '#94a3b8'
                                        })}
                                      </StarBtn>
                                    </CardPillsGroup>
                                  </CardTopRow>

                                  <CardContent>
                                    <CardTitle>{card.title}</CardTitle>
                                    <CardDescription>{card.description}</CardDescription>
                                  </CardContent>

                                  <CardFooter>
                                    <StatsBadgeGroup>
                                      <CategoryTag $bg={cardDept.tagBg} $color={cardDept.tagText}>
                                        {card.category}
                                      </CategoryTag>
                                      {card.stats && (
                                        <MetricTag $color={cardDept.primary} $bg={cardDept.bg} $border={cardDept.border}>
                                          <span className="pulse-dot" style={{ background: cardDept.primary }} />
                                          {card.stats}
                                        </MetricTag>
                                      )}
                                    </StatsBadgeGroup>

                                    <CardLaunchButton className="launch-arrow" $hoverBg={cardDept.primary}>
                                      {renderIcon('FiArrowRight', { size: 14 })}
                                    </CardLaunchButton>
                                  </CardFooter>
                                </PipelineCard>
                              );
                            })}
                        </AnimatePresence>

                        {stageCards.length === 0 && (
                          <ColumnEmptyBox>
                            <span className="icon">📂</span>
                            <span className="text">No modules in this queue</span>
                          </ColumnEmptyBox>
                        )}
                      </BoardColumnBody>
                    </BoardColumn>
                  );
                })}
              </BoardLayout>
            ) : (
              /* WORKSPACE DATA TABLE FORMAT */
              <TableCard>
                <TableWrapper>
                  <StyledTable>
                    <StyledThead>
                      <tr>
                        <Th style={{ width: '30%' }}>Module Name</Th>
                        <Th style={{ width: '32%' }}>Description</Th>
                        <Th style={{ width: '14%' }}>Category</Th>
                        <Th style={{ width: '12%' }}>Priority</Th>
                        <Th style={{ width: '12%', textAlign: 'right' }}>Actions</Th>
                      </tr>
                    </StyledThead>
                    <StyledTbody>
                      <AnimatePresence mode="popLayout">
                        {[...filteredCards]
                          .sort((a, b) => {
                            const aFav = favorites.includes(a.id);
                            const bFav = favorites.includes(b.id);
                            if (aFav && !bFav) return -1;
                            if (!aFav && bFav) return 1;
                            return 0;
                          })
                          .map((card) => {
                            const pStyle = getPriorityStyles(card.priority);
                            const cardDept = getDept(card.category);
                            const isFav = favorites.includes(card.id);

                            return (
                              <StyledTr key={card.id} onClick={() => handleCardClick(card)}>
                                <StyledTd>
                                  <TableModuleCell>
                                    <TableIconBox $gradient={cardDept.gradient} $shadow={cardDept.glow}>
                                      {renderIcon(card.icon, { size: 17, color: '#ffffff' })}
                                    </TableIconBox>
                                    <div>
                                      <TableModuleTitle>{card.title}</TableModuleTitle>
                                      <TableModuleStats>{card.stats} • {card.trend}</TableModuleStats>
                                    </div>
                                  </TableModuleCell>
                                </StyledTd>

                                <StyledTd>
                                  <TableDescText>{card.description}</TableDescText>
                                </StyledTd>

                                <StyledTd>
                                  <CategoryBadge $bg={cardDept.tagBg} $color={cardDept.tagText}>
                                    {card.category}
                                  </CategoryBadge>
                                </StyledTd>

                                <StyledTd>
                                  <PriorityBadge $color={pStyle.color} $bgColor={pStyle.bgColor} $borderColor={pStyle.borderColor}>
                                    <span className="dot" />
                                    {card.priority}
                                  </PriorityBadge>
                                </StyledTd>

                                <StyledTd style={{ textAlign: 'right' }}>
                                  <ActionBtnGroup onClick={e => e.stopPropagation()}>
                                    <StarTableBtn
                                      onClick={(e) => toggleFavorite(card.id, e)}
                                      $active={isFav}
                                      title={isFav ? "Remove bookmark" : "Bookmark"}
                                    >
                                      {renderIcon('FiStar', {
                                        size: 15,
                                        fill: isFav ? '#f59e0b' : 'none',
                                        stroke: isFav ? '#f59e0b' : '#94a3b8'
                                      })}
                                    </StarTableBtn>

                                    <LaunchCircleBtn onClick={() => handleCardClick(card)} title="Open module" $color={cardDept.primary}>
                                      {renderIcon('FiArrowRight', { size: 14 })}
                                    </LaunchCircleBtn>
                                  </ActionBtnGroup>
                                </StyledTd>
                              </StyledTr>
                            );
                          })}
                      </AnimatePresence>
                    </StyledTbody>
                  </StyledTable>
                </TableWrapper>
              </TableCard>
            )}
          </Suspense>

          {filteredCards.length === 0 && (
            <EmptyFilterState>
              <div className="icon">🔍</div>
              <h4>No matching workspaces found</h4>
              <p>Try refining your search keyword or clearing the selected category filters.</p>
              <button onClick={resetAllFilters}>Reset Workspace Filters</button>
            </EmptyFilterState>
          )}
        </ModulesSection>
      </DashboardContainer>

      {/* Cancel Order Picker Modal */}
      <AnimatePresence>
        {showCancelPicker && (
          <ModalBackdrop
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCancelPicker(false)}
          >
            <ModalCard
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              onClick={(e) => e.stopPropagation()}
            >
              <ModalHeader>
                <div>
                  <ModalTitle>Cancel Order Module</ModalTitle>
                  <ModalSub>Select the target cancellation system to open</ModalSub>
                </div>
                <ModalCloseBtn onClick={() => setShowCancelPicker(false)}>
                  {renderIcon('FiX', { size: 16 })}
                </ModalCloseBtn>
              </ModalHeader>

              <ModalBody>
                <ModalOptionList>
                  <ModalOptionItem onClick={() => handlePick('sale')}>
                    <OptionIconBox $gradient="linear-gradient(135deg, #2563eb, #3b82f6)">
                      {renderIcon('FiShoppingCart', { size: 22, color: '#ffffff' })}
                    </OptionIconBox>
                    <OptionTextWrap>
                      <OptionHeading>Sales Order Cancellation</OptionHeading>
                      <OptionSubHeading>Manage customer-facing sales orders and terminations</OptionSubHeading>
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
                      <OptionSubHeading>Halt and archive factory internal cutting & production lots</OptionSubHeading>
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

// Loading Skeleton
const LoadingSkeleton = () => (
  <ModuleGrid>
    {[...Array(8)].map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </ModuleGrid>
);

const SkeletonCard = styled.div`
  background: #ffffff;
  border-radius: 16px;
  height: 185px;
  border: 1px solid #e2e8f0;
  animation: ${shimmer} 1.6s infinite linear;
  background: linear-gradient(90deg, #ffffff 0%, #f1f5f9 50%, #ffffff 100%);
  background-size: 200% 100%;
`;

// ================= STYLED COMPONENTS =================

const DashboardContainer = styled.div`
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 70px);
  background: 
    radial-gradient(1400px 500px at 0% 0%, rgba(37, 99, 235, 0.05), transparent 70%),
    radial-gradient(1400px 500px at 100% 0%, rgba(124, 58, 237, 0.04), transparent 70%),
    radial-gradient(1200px 600px at 50% 100%, rgba(5, 150, 105, 0.03), transparent 70%),
    #f8fafc;
  padding: 1.25rem 2.25rem 4rem;
  width: 100%;
  max-width: 100% !important;
  margin: 0;
  box-sizing: border-box;
  position: relative;

  @media (max-width: 1024px) {
    padding: 1rem 1.25rem 2.5rem;
  }
  @media (max-width: 640px) {
    padding: 0.75rem 0.75rem 2rem;
  }
`;

const HeroCommandBar = styled.div`
  position: relative;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1.5rem;
  padding: 1.6rem 2.25rem;
  border-radius: 22px;
  background: linear-gradient(135deg, #071329 0%, #0d2354 40%, #1e40af 80%, #2563eb 100%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 20px 40px -8px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(255, 255, 255, 0.1) inset;
`;

const HeroGlowOrb = styled.div`
  position: absolute;
  top: ${props => props.$top};
  right: ${props => props.$right};
  left: ${props => props.$left};
  width: ${props => props.$size};
  height: ${props => props.$size};
  border-radius: 50%;
  background: ${props => props.$color};
  filter: blur(60px);
  pointer-events: none;
  animation: ${floatOrb} 8s infinite ease-in-out;
`;

const HeroLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  position: relative;
  z-index: 2;
`;

const GreetingBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.74rem;
  font-weight: 700;
  color: #93c5fd;
  text-transform: uppercase;
  letter-spacing: 0.08em;
`;

const GreetingSparkle = styled.span`
  font-size: 0.95rem;
`;

const SystemPulseDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #34d399;
  animation: ${radarPulse} 2s infinite cubic-bezier(0.4, 0, 0.6, 1);
`;

const HeroHeadline = styled.h1`
  font-size: 1.6rem;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.02em;
  line-height: 1.2;

  span {
    background: linear-gradient(135deg, #bfdbfe, #93c5fd);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    font-weight: 800;
  }

  @media (max-width: 640px) {
    font-size: 1.3rem;
  }
`;

const HeroSubline = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.82rem;
  color: rgba(226, 232, 240, 0.9);
  font-weight: 500;

  .divider {
    opacity: 0.45;
  }

  @media (max-width: 640px) {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.2rem;
    .divider { display: none; }
  }
`;

const HeroRight = styled.div`
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex-wrap: wrap;
  position: relative;
  z-index: 2;

  @media (max-width: 1024px) {
    width: 100%;
  }
`;

const QuickActionsGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.55rem;

  @media (max-width: 768px) {
    display: none;
  }
`;

const QuickActionBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.58rem 1rem;
  border-radius: 12px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);
  border: 1px solid rgba(255, 255, 255, 0.2);

  ${props => props.$secondary ? css`
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    backdrop-filter: blur(8px);
    &:hover {
      background: rgba(255, 255, 255, 0.24);
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
    }
  ` : css`
    background: #ffffff;
    color: #1e40af;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
    &:hover {
      background: #f8fafc;
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
    }
  `}
`;

const SegmentedToggle = styled.div`
  display: flex;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  padding: 0.25rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);

  @media (max-width: 580px) {
    width: 100%;
  }
`;

const ToggleTab = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.55rem 0.9rem;
  border: none;
  background: ${props => props.$active ? '#ffffff' : 'transparent'};
  color: ${props => props.$active ? '#0f172a' : '#cbd5e1'};
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  box-shadow: ${props => props.$active ? '0 4px 14px rgba(0, 0, 0, 0.18)' : 'none'};
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    color: ${props => props.$active ? '#0f172a' : '#ffffff'};
  }

  @media (max-width: 580px) {
    flex: 1;
  }
`;

const HeroSearchBar = styled.div`
  display: flex;
  align-items: center;
  background: #ffffff;
  padding: 0.58rem 1rem;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  width: 300px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  transition: all 0.22s ease;

  &:focus-within {
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25), 0 6px 20px rgba(0, 0, 0, 0.16);
  }

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const SearchIconWrap = styled.div`
  display: flex;
  align-items: center;
  color: #2563eb;
  margin-right: 0.55rem;
`;

const HeroSearchInput = styled.input`
  border: none;
  outline: none;
  background: transparent;
  font-size: 0.82rem;
  font-weight: 600;
  color: #0f172a;
  width: 100%;

  &::placeholder {
    color: #94a3b8;
  }
`;

const ClearSearchBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  align-items: center;
  padding: 0.2rem;
  border-radius: 4px;

  &:hover {
    color: #0f172a;
    background: #f1f5f9;
  }
`;

const KbdHint = styled.kbd`
  font-size: 0.65rem;
  font-weight: 700;
  color: #64748b;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  padding: 0.15rem 0.35rem;
  font-family: inherit;
`;

/* METRIC / KPI STATS DECK */
const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.25rem;
  margin-top: 1.25rem;
  width: 100%;

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (max-width: 580px) {
    grid-template-columns: 1fr;
  }
`;

const MetricCard = styled(motion.div)`
  background: #ffffff;
  padding: 1.25rem 1.4rem;
  border-radius: 18px;
  border: 1px solid ${props => props.$active ? '#2563eb' : '#e2e8f0'};
  box-shadow: ${props => props.$active ? '0 12px 28px -4px rgba(37, 99, 235, 0.18)' : '0 2px 8px rgba(15, 23, 42, 0.04)'};
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: #3b82f6;
    box-shadow: 0 14px 32px -4px rgba(37, 99, 235, 0.16);
  }
`;

const MetricGlowLine = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3.5px;
  background: ${props => props.$gradient};
`;

const MetricTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.85rem;
`;

const MetricIconBox = styled.div`
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: ${props => props.$gradient};
  box-shadow: 0 4px 12px ${props => props.$shadow || 'rgba(0, 0, 0, 0.1)'};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const MetricPill = styled.span`
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.25rem 0.65rem;
  border-radius: 20px;

  ${props => props.$type === 'blue' && css`
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  `}
  ${props => props.$type === 'amber' && css`
    background: #fffbeb;
    color: #b45309;
    border: 1px solid #fde68a;
  `}
  ${props => props.$type === 'rose' && css`
    background: #fef2f2;
    color: #b91c1c;
    border: 1px solid #fecaca;
  `}
  ${props => props.$type === 'emerald' && css`
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
  `}
`;

const MetricValue = styled.div`
  font-size: 2rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.1;
  letter-spacing: -0.03em;
`;

const MetricLabel = styled.div`
  font-size: 0.8rem;
  font-weight: 600;
  color: #64748b;
  margin-top: 0.35rem;
`;

/* PINNED / STARRED SHORTCUTS TRAY */
const PinnedTrayWrapper = styled.div`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  padding: 1rem 1.35rem;
  margin-top: 1.25rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  width: 100%;
`;

const PinnedTrayHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
`;

const PinnedTrayTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #1e40af;

  .star-pulse {
    display: flex;
    animation: ${pulseGlow} 2.5s infinite ease-in-out;
  }
`;

const PinnedCount = styled.span`
  font-size: 0.72rem;
  font-weight: 700;
  color: #94a3b8;
`;

const PinnedChipsList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
`;

const PinnedChip = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.85rem;
  background: #f8fafc;
  border: 1px solid ${props => props.$borderColor || '#e2e8f0'};
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: #ffffff;
    box-shadow: 0 6px 16px rgba(37, 99, 235, 0.1);

    .unstar-btn {
      opacity: 1;
    }
  }
`;

const PinnedChipIcon = styled.div`
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: ${props => props.$bg};
  color: ${props => props.$color};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const PinnedChipText = styled.span`
  font-size: 0.82rem;
  font-weight: 700;
  color: #0f172a;
`;

const PinnedUnstarBtn = styled.button.attrs({ className: 'unstar-btn' })`
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  align-items: center;
  padding: 0.15rem;
  border-radius: 4px;
  opacity: 0.4;
  transition: all 0.15s;

  &:hover {
    color: #dc2626;
    opacity: 1;
  }
`;

/* CATEGORY TABS & FILTER TOOLBAR */
const CategoryNavigationSection = styled.div`
  margin-top: 1.5rem;
  width: 100%;
`;

const CategoryTabsContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  background: #ffffff;
  padding: 0.75rem 1rem;
  border-radius: 18px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
`;

const CategoryTabsList = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  overflow-x: auto;
  padding-bottom: 2px;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    height: 4px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: #e2e8f0;
    border-radius: 10px;
  }
`;

const CategoryTabButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0.95rem;
  border-radius: 12px;
  border: 1px solid ${props => props.$active ? 'transparent' : 'transparent'};
  background: ${props => props.$active ? props.$deptGradient : '#f8fafc'};
  color: ${props => props.$active ? '#ffffff' : '#334155'};
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: ${props => props.$active ? '0 4px 14px rgba(0, 0, 0, 0.15)' : 'none'};
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    background: ${props => props.$active ? props.$deptGradient : '#f1f5f9'};
    color: ${props => props.$active ? '#ffffff' : '#0f172a'};
    transform: translateY(-1px);
  }
`;

const CategoryTabIcon = styled.span`
  display: flex;
  align-items: center;
  color: ${props => props.$active ? '#ffffff' : props.$color};
`;

const CategoryTabCount = styled.span`
  font-size: 0.7rem;
  font-weight: 800;
  padding: 0.12rem 0.5rem;
  border-radius: 8px;
  background: ${props => props.$active ? 'rgba(255, 255, 255, 0.25)' : '#e2e8f0'};
  color: ${props => props.$active ? '#ffffff' : '#475569'};
`;

const PriorityFilterGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
`;

const FilterChip = styled.button`
  padding: 0.5rem 0.85rem;
  border-radius: 10px;
  border: 1px solid ${props => props.$active ? (props.$color || '#2563eb') : '#e2e8f0'};
  background: ${props => props.$active ? '#ffffff' : '#f8fafc'};
  color: ${props => props.$active ? (props.$color || '#2563eb') : '#64748b'};
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
  box-shadow: ${props => props.$active ? '0 2px 8px rgba(0, 0, 0, 0.08)' : 'none'};

  &:hover {
    background: #ffffff;
    border-color: ${props => props.$color || '#3b82f6'};
    color: ${props => props.$color || '#1e40af'};
    transform: translateY(-1px);
  }
`;

/* MODULES SECTION */
const ModulesSection = styled.div`
  margin-top: 1.5rem;
  width: 100%;
`;

const SectionHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.15rem;
  flex-wrap: wrap;
  gap: 0.75rem;
`;

const SectionTitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.65rem;
`;

const SectionTitle = styled.h3`
  font-size: 1.2rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.01em;
`;

const CountPill = styled.span`
  background: #f1f5f9;
  color: #475569;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.22rem 0.65rem;
  border-radius: 20px;
  border: 1px solid #e2e8f0;
`;

const ActiveFilterChip = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.18rem 0.55rem;
  border-radius: 12px;

  button {
    background: none;
    border: none;
    cursor: pointer;
    color: #1d4ed8;
    display: flex;
    align-items: center;
    padding: 0;
  }
`;

const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

const ResetButton = styled.button`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  color: #64748b;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover {
    color: #0f172a;
    border-color: #cbd5e1;
    background: #f8fafc;
    transform: translateY(-1px);
  }
`;

/* FULL-WIDTH RESPONSIVE CARD GRID WITH SHINE ANIMATION */
const ModuleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 1.35rem;
  width: 100%;
`;

const ModuleCard = styled(motion.div)`
  background: #ffffff;
  border-radius: 18px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  padding: 1.4rem 1.4rem 1.25rem;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.22s ease, box-shadow 0.22s ease;

  /* Subtle shine sweep on hover */
  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 60%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
    transform: skewX(-25deg);
    transition: 0.65s;
    pointer-events: none;
  }

  &:hover {
    border-color: ${props => props.$deptColor || '#3b82f6'};
    box-shadow: 0 16px 36px -4px ${props => props.$deptGlow || 'rgba(37, 99, 235, 0.14)'};

    &::after {
      left: 140%;
    }

    .launch-arrow {
      background: ${props => props.$deptColor || '#2563eb'};
      color: #ffffff;
      transform: translateX(3px);
    }
  }
`;

const CardAccentLine = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3.5px;
  background: ${props => props.$gradient || '#2563eb'};
`;

const CardTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.9rem;
`;

const CardIconCircle = styled.div`
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: ${props => props.$gradient || '#2563eb'};
  box-shadow: 0 4px 12px ${props => props.$shadow || 'rgba(37, 99, 235, 0.25)'};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const CardPillsGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
`;

const PriorityTag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 0.22rem 0.6rem;
  border-radius: 20px;
  background: ${props => props.$bg};
  color: ${props => props.$color};
  border: 1px solid ${props => props.$border};

  .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${props => props.$color};
  }
`;

const StarBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.35rem;
  border-radius: 7px;
  transition: all 0.18s ease;

  &:hover {
    background: #f1f5f9;
    transform: scale(1.1);
  }
`;

const CardContent = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-bottom: 1.1rem;
`;

const CardTitle = styled.h4`
  font-size: 1.1rem;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.01em;
  margin-bottom: 0.35rem;
`;

const CardDescription = styled.p`
  font-size: 0.82rem;
  color: #64748b;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 0.85rem;
  border-top: 1px solid #f1f5f9;
`;

const StatsBadgeGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
`;

const CategoryTag = styled.span`
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: ${props => props.$color || '#64748b'};
  background: ${props => props.$bg || '#f1f5f9'};
  padding: 0.2rem 0.55rem;
  border-radius: 8px;
`;

const MetricTag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.68rem;
  font-weight: 700;
  color: ${props => props.$color || '#0369a1'};
  background: ${props => props.$bg || '#f0f9ff'};
  border: 1px solid ${props => props.$border || '#bae6fd'};
  padding: 0.18rem 0.5rem;
  border-radius: 8px;

  .pulse-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
  }
`;

const CardLaunchButton = styled.div`
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: #f1f5f9;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);
`;

/* KANBAN PIPELINE BOARD LAYOUT */
const BoardLayout = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.35rem;
  width: 100%;

  @media (max-width: 1300px) {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (max-width: 680px) {
    grid-template-columns: 1fr;
  }
`;

const BoardColumn = styled.div`
  background: #f8fafc;
  border: 1px solid ${props => props.$borderColor ? `${props.$borderColor}22` : '#e2e8f0'};
  border-radius: 18px;
  padding: 1.15rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.02);
`;

const ColumnHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.75rem;
  border-bottom: 2px solid ${props => props.$borderColor || '#e2e8f0'};
`;

const ColumnHeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
`;

const ColumnIconWrap = styled.div`
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: ${props => props.$gradient};
  box-shadow: 0 3px 8px ${props => props.$shadow || 'rgba(0, 0, 0, 0.12)'};
  display: flex;
  align-items: center;
  justify-content: center;
`;

const ColumnTitleText = styled.h4`
  font-size: 0.85rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.01em;
`;

const ColumnBadge = styled.span`
  font-size: 0.72rem;
  font-weight: 800;
  background: #ffffff;
  color: ${props => props.$color || '#334155'};
  border: 1px solid #e2e8f0;
  padding: 0.12rem 0.5rem;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
`;

const BoardColumnBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const PipelineCard = styled(motion.div)`
  background: #ffffff;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  padding: 1.1rem;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
  transition: all 0.22s ease;

  &:hover {
    border-color: ${props => props.$deptColor || '#3b82f6'};
    box-shadow: 0 12px 24px -4px ${props => props.$deptGlow || 'rgba(37, 99, 235, 0.12)'};

    .launch-arrow {
      background: ${props => props.$deptColor || '#2563eb'};
      color: #ffffff;
    }
  }
`;

const ColumnEmptyBox = styled.div`
  padding: 2.5rem 1rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;

  .icon { font-size: 1.6rem; opacity: 0.6; }
  .text { font-size: 0.78rem; font-weight: 600; color: #94a3b8; }
`;

/* DATA TABLE LAYOUT */
const TableCard = styled.div`
  background: #ffffff;
  border-radius: 18px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  overflow: hidden;
  width: 100%;
`;

const TableWrapper = styled.div`
  overflow-x: auto;
`;

const StyledTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  text-align: left;
`;

const StyledThead = styled.thead`
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
`;

const Th = styled.th`
  padding: 0.95rem 1.4rem;
  font-size: 0.74rem;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const StyledTbody = styled.tbody``;

const StyledTr = styled.tr`
  border-bottom: 1px solid #f1f5f9;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover {
    background: #f8fafc;
  }
`;

const StyledTd = styled.td`
  padding: 0.95rem 1.4rem;
  vertical-align: middle;
`;

const TableModuleCell = styled.div`
  display: flex;
  align-items: center;
  gap: 0.85rem;
`;

const TableIconBox = styled.div`
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: ${props => props.$gradient};
  box-shadow: 0 3px 8px ${props => props.$shadow || 'rgba(0, 0, 0, 0.1)'};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const TableModuleTitle = styled.div`
  font-size: 0.92rem;
  font-weight: 700;
  color: #0f172a;
`;

const TableModuleStats = styled.div`
  font-size: 0.74rem;
  color: #64748b;
  font-weight: 600;
`;

const TableDescText = styled.span`
  font-size: 0.82rem;
  color: #64748b;
`;

const CategoryBadge = styled.span`
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.22rem 0.6rem;
  border-radius: 8px;
  background: ${props => props.$bg || '#f1f5f9'};
  color: ${props => props.$color || '#334155'};
`;

const PriorityBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.68rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 0.22rem 0.6rem;
  border-radius: 20px;
  background: ${props => props.$bgColor};
  color: ${props => props.$color};
  border: 1px solid ${props => props.$borderColor};

  .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${props => props.$color};
  }
`;

const ActionBtnGroup = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
`;

const StarTableBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.4rem;
  border-radius: 7px;
  color: ${props => props.$active ? '#f59e0b' : '#94a3b8'};

  &:hover {
    background: #f1f5f9;
  }
`;

const LaunchCircleBtn = styled.button`
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: ${props => props.$color || '#2563eb'};
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.18s ease;

  &:hover {
    background: ${props => props.$color || '#2563eb'};
    color: #ffffff;
    border-color: ${props => props.$color || '#2563eb'};
    transform: translateX(2px);
  }
`;

const EmptyFilterState = styled.div`
  padding: 4.5rem 1.5rem;
  text-align: center;
  background: #ffffff;
  border-radius: 18px;
  border: 1px dashed #cbd5e1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;

  .icon { font-size: 2.4rem; margin-bottom: 0.25rem; }
  h4 { font-size: 1.15rem; font-weight: 800; color: #0f172a; }
  p { font-size: 0.85rem; color: #64748b; max-width: 440px; }
  button {
    margin-top: 0.85rem;
    padding: 0.6rem 1.25rem;
    background: linear-gradient(135deg, #1d4ed8, #2563eb);
    color: #ffffff;
    border: none;
    border-radius: 12px;
    font-size: 0.84rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(37, 99, 235, 0.25);
    transition: all 0.18s ease;

    &:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
    }
  }
`;

/* CANCEL ORDER MODAL */
const ModalBackdrop = styled(motion.div)`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  padding: 1rem;
`;

const ModalCard = styled(motion.div)`
  background: #ffffff;
  width: 100%;
  max-width: 490px;
  border-radius: 22px;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.3);
  border: 1px solid #e2e8f0;
  overflow: hidden;
`;

const ModalHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.35rem 1.6rem 1.1rem;
  border-bottom: 1px solid #f1f5f9;
`;

const ModalTitle = styled.h3`
  font-size: 1.2rem;
  font-weight: 800;
  color: #0f172a;
`;

const ModalSub = styled.p`
  font-size: 0.8rem;
  color: #64748b;
  margin-top: 0.25rem;
`;

const ModalCloseBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  padding: 0.35rem;
  border-radius: 7px;

  &:hover {
    color: #0f172a;
    background: #f1f5f9;
  }
`;

const ModalBody = styled.div`
  padding: 1.35rem 1.6rem 1.6rem;
`;

const ModalOptionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const ModalOptionItem = styled.div`
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding: 1.1rem 1.25rem;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    border-color: #3b82f6;
    background: #eff6ff;
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(37, 99, 235, 0.1);

    .opt-arrow {
      color: #2563eb;
      transform: translateX(4px);
    }
  }
`;

const OptionIconBox = styled.div`
  width: 46px;
  height: 46px;
  border-radius: 12px;
  background: ${props => props.$gradient};
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const OptionTextWrap = styled.div`
  flex: 1;
`;

const OptionHeading = styled.div`
  font-size: 0.98rem;
  font-weight: 700;
  color: #0f172a;
`;

const OptionSubHeading = styled.div`
  font-size: 0.78rem;
  color: #64748b;
  margin-top: 0.2rem;
`;

const OptionArrowWrap = styled.div.attrs({ className: 'opt-arrow' })`
  color: #94a3b8;
  display: flex;
  align-items: center;
  transition: all 0.2s ease;
`;

export default SalesDashboard;
