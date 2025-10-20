
import React, { useState, useEffect, useContext, createContext, useCallback } from 'react';
import type { User, Media, PageData, MediaListStatus } from './types';
import { handleLogin, handleLogout, getTokenFromUrl, fetchAniList, GET_BROWSE_DATA, GET_VIEWER, SEARCH_ANIME, GET_ANIME_DETAILS, GET_USER_LISTS, SAVE_MEDIA_LIST_ENTRY } from './services/anilist';
import { Button } from './components/ui';
import { Card, CardContent } from './components/ui';
import { Input } from './components/ui';
import { Badge } from './components/ui';
import { Spinner } from './components/ui';
import { SearchIcon, UserIcon, StarIcon, ChevronLeftIcon, ChevronDownIcon } from './components/Icons';

// --- AUTH CONTEXT ---
interface AuthContextType {
    token: string | null;
    user: User | null;
    loading: boolean;
    login: () => void;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [token, setToken] = useState<string | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initializeAuth = async () => {
            const existingToken = getTokenFromUrl();
            if (existingToken) {
                setToken(existingToken);
                try {
                    const data = await fetchAniList<{ Viewer: User }> (GET_VIEWER, {}, existingToken);
                    setUser(data.Viewer);
                } catch (error) {
                    console.error('Failed to fetch user:', error);
                    handleLogout(); // Token is likely invalid
                }
            }
            setLoading(false);
        };
        initializeAuth();
    }, []);

    const value = { token, user, loading, login: handleLogin, logout: handleLogout };
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};

// --- ROUTER ---
const useHashRouter = () => {
    const [hash, setHash] = useState(window.location.hash);

    const onHashChange = useCallback(() => {
        setHash(window.location.hash);
    }, []);

    useEffect(() => {
        window.addEventListener('hashchange', onHashChange);
        return () => window.removeEventListener('hashchange', onHashChange);
    }, [onHashChange]);

    const route = hash.replace(/^#\/?|\/$/g, '').split('/');
    return { route, navigate: (path: string) => window.location.hash = path };
};

// --- HOOKS ---
function useAniListQuery<T,>(query: string, variables: Record<string, any> = {}, skip = false) {
    const [data, setData] = useState<T | null>(null);
    const [loading, setLoading] = useState(!skip);
    const [error, setError] = useState<Error | null>(null);
    const { token } = useAuth();

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await fetchAniList<T>(query, variables, token);
            setData(result);
        } catch (err) {
            setError(err instanceof Error ? err : new Error('An unknown error occurred'));
        } finally {
            setLoading(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query, JSON.stringify(variables), token]);

    useEffect(() => {
        if (!skip) {
            fetchData();
        }
    }, [fetchData, skip]);

    return { data, loading, error, refetch: fetchData };
}


// --- COMPONENTS ---

const AnimeCard: React.FC<{ media: Media, onNavigate: (path: string) => void }> = ({ media, onNavigate }) => (
    <Card onClick={() => onNavigate(`/anime/${media.id}`)} className="cursor-pointer group overflow-hidden flex-shrink-0 w-40 md:w-48 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-blue-500/30">
        <div className="relative">
            <img src={media.coverImage.extraLarge} alt={media.title.romaji} className="w-full h-60 md:h-72 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
            {media.averageScore && (
                 <Badge variant="secondary" className="absolute top-2 right-2 flex items-center gap-1">
                    <StarIcon className="w-3 h-3 text-yellow-400 fill-yellow-400" /> {media.averageScore}
                 </Badge>
            )}
            <p className="absolute bottom-2 left-2 right-2 text-sm font-bold text-white group-hover:text-blue-400 transition-colors">{media.title.english || media.title.romaji}</p>
        </div>
    </Card>
);

const AnimeCarousel: React.FC<{ title: string, media: Media[] | undefined, onNavigate: (path: string) => void }> = ({ title, media, onNavigate }) => (
    <section className={title ? "mb-8" : ""}>
        {title && <h2 className="text-2xl font-bold mb-4 px-4 md:px-8">{title}</h2>}
        <div className={`flex overflow-x-auto space-x-4 pb-4 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-800/50 ${title ? 'px-4 md:px-8' : ''}`}>
            {media?.map(item => <AnimeCard key={item.id} media={item} onNavigate={onNavigate}/>)}
        </div>
    </section>
);


const HomePage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
    const [season, setSeason] = useState('SUMMER');
    const [year, setYear] = useState(new Date().getFullYear());

    useEffect(() => {
        const month = new Date().getMonth();
        if (month < 3) setSeason('WINTER');
        else if (month < 6) setSeason('SPRING');
        else if (month < 9) setSeason('SUMMER');
        else setSeason('FALL');
    }, []);

    const { data, loading } = useAniListQuery<{ trending: PageData<Media>, popular: PageData<Media>, seasonal: PageData<Media> }>(
        GET_BROWSE_DATA,
        { season: season, seasonYear: year, page: 1, perPage: 15 }
    );
    
    if (loading) return <Spinner />;

    return (
        <div>
            <AnimeCarousel title="Trending Now" media={data?.trending.media} onNavigate={onNavigate}/>
            <AnimeCarousel title="Popular All Time" media={data?.popular.media} onNavigate={onNavigate}/>
            <AnimeCarousel title={`Popular This Season (${season} ${year})`} media={data?.seasonal.media} onNavigate={onNavigate}/>
        </div>
    );
};

const SearchPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [submittedSearch, setSubmittedSearch] = useState('');

    const {data, loading} = useAniListQuery<{Page: PageData<Media>}>(
        SEARCH_ANIME, 
        { search: submittedSearch, page: 1, perPage: 20, sort: 'POPULARITY_DESC' }, 
        !submittedSearch
    );

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmittedSearch(searchTerm);
    };
    
    return (
        <div className="px-4 md:px-8">
            <h1 className="text-3xl font-bold mb-6">Search Anime</h1>
            <form onSubmit={handleSearch} className="flex gap-2 mb-8">
                <Input 
                    placeholder="Search for an anime..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-grow"
                />
                <Button type="submit"><SearchIcon className="w-5 h-5"/></Button>
            </form>
            {loading && <Spinner />}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {data?.Page.media.map(media => (
                    <AnimeCard key={media.id} media={media} onNavigate={onNavigate}/>
                ))}
            </div>
        </div>
    );
};

const InfoRow = ({ label, value }: { label: string, value: string | number | null | undefined }) => {
    if (!value) return null;
    return (
        <div>
            <p className="font-semibold text-slate-300">{label}</p>
            <p className="text-slate-400 capitalize">{typeof value === 'string' ? value.toLowerCase().replace(/_/g, ' ') : value}</p>
        </div>
    );
};

const CollapsibleSection: React.FC<{ title: string, children: React.ReactNode, defaultOpen?: boolean }> = ({ title, children, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="border-t border-slate-800">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center text-left py-4">
                <h3 className="text-xl font-semibold">{title}</h3>
                <ChevronDownIcon className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="pb-4">{children}</div>}
        </div>
    );
};

const AnimeDetailPage: React.FC<{ id: string, onNavigate: (path: string) => void }> = ({ id, onNavigate }) => {
    const { token } = useAuth();
    const {data, loading, error, refetch} = useAniListQuery<{ Media: Media }>(GET_ANIME_DETAILS, { id: parseInt(id) });
    const anime = data?.Media;

    const handleSaveToList = async (status: MediaListStatus) => {
        if (!token || !anime) return;
        try {
            await fetchAniList(SAVE_MEDIA_LIST_ENTRY, { mediaId: anime.id, status }, token);
            refetch(); // Refetch to update list entry status
        } catch (e) {
            console.error('Failed to save to list', e);
            alert('Failed to save to list.');
        }
    };
    
    if (loading) return <Spinner />;
    if (error || !anime) return <div className="text-center p-8">Could not load anime details.</div>;

    return (
        <div>
            <div className="relative h-48 md:h-64 lg:h-80 bg-cover bg-center" style={{ backgroundImage: `url(${anime.bannerImage || anime.coverImage.extraLarge})` }}>
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
            </div>
            <div className="relative px-4 md:px-8 pb-8 -mt-24 md:-mt-32">
                <div className="flex flex-col md:flex-row gap-6 max-w-5xl mx-auto">
                    <div className="flex-shrink-0 w-40 md:w-56 mx-auto md:mx-0">
                        <img src={anime.coverImage.extraLarge} alt={anime.title.romaji} className="rounded-lg shadow-lg w-full" />
                    </div>
                    <div className="flex-grow pt-4 text-center md:text-left">
                        <h1 className="text-3xl lg:text-4xl font-bold text-white">{anime.title.english || anime.title.romaji}</h1>
                        <h2 className="text-lg text-slate-400 mb-4">{anime.title.native}</h2>
                        <div className="flex flex-wrap gap-2 justify-center md:justify-start mb-4">
                            {anime.genres.map(genre => <Badge key={genre}>{genre}</Badge>)}
                        </div>
                        {token && (
                            <div className="flex gap-2 justify-center md:justify-start">
                                <select 
                                    value={anime.mediaListEntry?.status || ''}
                                    onChange={(e) => handleSaveToList(e.target.value as MediaListStatus)}
                                    className="h-10 px-4 py-2 rounded-md border border-slate-800 bg-slate-900 text-sm"
                                >
                                    <option value="">Add to List</option>
                                    <option value="PLANNING">Planning</option>
                                    <option value="CURRENT">Watching</option>
                                    <option value="COMPLETED">Completed</option>
                                    <option value="DROPPED">Dropped</option>
                                    <option value="PAUSED">Paused</option>
                                </select>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 mt-8 max-w-7xl mx-auto px-4 md:px-8">
                <div className="lg:col-span-3">
                    <div className="bg-slate-900/50 p-4 rounded-lg mb-6">
                        <h3 className="text-xl font-semibold mb-2">Description</h3>
                        <p className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">{anime.description?.replace(/<br\s*\/?>/gi, '\n')}</p>
                    </div>

                    {anime.relations?.edges.length > 0 && (
                        <CollapsibleSection title="Relations" defaultOpen={true}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {anime.relations.edges.map(edge => (
                                    <div key={`${edge.node.id}-${edge.relationType}`} onClick={() => onNavigate(`/anime/${edge.node.id}`)} className="flex items-center gap-4 bg-slate-900 p-2 rounded-md cursor-pointer hover:bg-slate-800 transition-colors">
                                        <img src={edge.node.coverImage.extraLarge} alt={edge.node.title.romaji} className="w-12 h-16 object-cover rounded"/>
                                        <div>
                                            <p className="text-xs text-slate-400 capitalize">{edge.relationType.replace(/_/g, ' ').toLowerCase()}</p>
                                            <p className="font-semibold text-sm">{edge.node.title.english || edge.node.title.romaji}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CollapsibleSection>
                    )}
                     {anime.recommendations?.nodes.length > 0 && (
                        <CollapsibleSection title="Recommendations" defaultOpen={true}>
                            <AnimeCarousel title="" media={anime.recommendations.nodes.map(n => n.mediaRecommendation)} onNavigate={onNavigate}/>
                        </CollapsibleSection>
                    )}
                </div>

                <div className="lg:col-span-1">
                    <Card className="sticky top-20">
                        <CardContent className="p-4 space-y-3 text-sm">
                            <InfoRow label="Format" value={anime.format} />
                            <InfoRow label="Episodes" value={anime.episodes} />
                            <InfoRow label="Episode Duration" value={anime.duration ? `${anime.duration} min` : null} />
                            <InfoRow label="Status" value={anime.status} />
                            <InfoRow label="Season" value={anime.season && anime.seasonYear ? `${anime.season} ${anime.seasonYear}`: null} />
                            <InfoRow label="Avg. Score" value={anime.averageScore ? `${anime.averageScore}%` : null} />
                            {anime.studios?.nodes?.length > 0 && (
                                 <div>
                                    <p className="font-semibold text-slate-300">Studios</p>
                                    <p className="text-slate-400">{anime.studios.nodes.map(s => s.name).join(', ')}</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
};


const ProfilePage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
    const { user, loading: authLoading } = useAuth();
    const [activeTab, setActiveTab] = useState<MediaListStatus>('CURRENT');
    const [sortField, setSortField] = useState('UPDATED_TIME');
    const [sortOrder, setSortOrder] = useState('DESC');

    const tabs: MediaListStatus[] = ['CURRENT', 'PLANNING', 'COMPLETED', 'PAUSED', 'DROPPED'];
    const sortOptions = [
        { value: 'UPDATED_TIME', label: 'Last Updated' },
        { value: 'MEDIA_TITLE_ROMAJI', label: 'Title' },
        { value: 'SCORE', label: 'Score' },
        { value: 'PROGRESS', label: 'Progress' },
        { value: 'STATUS', label: 'Status' },
    ];

    const sortVariable = `${sortField}_${sortOrder}`;

    const { data, loading: listLoading } = useAniListQuery<{Page: {mediaList: {media: Media}[]} }>(
        GET_USER_LISTS,
        { userId: user?.id, status: activeTab, sort: [sortVariable] },
        !user?.id
    );

    if (authLoading) return <Spinner />;

    if (!user) {
        return (
            <div className="text-center p-8">
                <p className="mb-4">You must be logged in to view your profile.</p>
                <Button onClick={handleLogin}>Login with AniList</Button>
            </div>
        );
    }
    
    return (
        <div className="px-4 md:px-8">
             <div className="flex items-center gap-4 mb-8">
                <img src={user.avatar.large} alt={user.name} className="w-20 h-20 rounded-full"/>
                <div>
                    <h1 className="text-3xl font-bold">{user.name}'s Profile</h1>
                    <p className="text-slate-400">Your Anime Lists</p>
                </div>
            </div>
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div className="w-full md:w-auto border-b border-slate-800">
                    <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Tabs">
                        {tabs.map(tab => (
                            <button key={tab} onClick={() => setActiveTab(tab)}
                                className={`${
                                    activeTab === tab
                                    ? 'border-blue-500 text-blue-500'
                                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-500'
                                } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize`}
                            >
                               {tab.toLowerCase()}
                            </button>
                        ))}
                    </nav>
                </div>
                <div className="flex gap-2 items-center flex-shrink-0">
                    <select
                        value={sortField}
                        onChange={(e) => setSortField(e.target.value)}
                        className="h-10 px-3 py-2 rounded-md border border-slate-800 bg-slate-900 text-sm"
                        aria-label="Sort by field"
                    >
                        {sortOptions.map(option => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                    </select>
                    <select
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value)}
                        className="h-10 px-3 py-2 rounded-md border border-slate-800 bg-slate-900 text-sm"
                        aria-label="Sort order"
                    >
                        <option value="DESC">Descending</option>
                        <option value="ASC">Ascending</option>
                    </select>
                </div>
            </div>
            
            {listLoading && <Spinner />}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {data?.Page?.mediaList?.map(item => (
                     <AnimeCard key={item.media.id} media={item.media} onNavigate={onNavigate} />
                ))}
            </div>
        </div>
    );
};


// --- APP ---
export default function App() {
    return (
        <AuthProvider>
            <MainApp />
        </AuthProvider>
    );
}

function MainApp() {
    const { user, loading, login, logout } = useAuth();
    const { route, navigate } = useHashRouter();

    const renderContent = () => {
        const page = route[0] || 'home';
        const param = route[1];

        switch (page) {
            case 'home':
                return <HomePage onNavigate={navigate} />;
            case 'search':
                return <SearchPage onNavigate={navigate} />;
            case 'anime':
                if (param) return <AnimeDetailPage id={param} onNavigate={navigate} />;
                return <HomePage onNavigate={navigate} />;
            case 'profile':
                return <ProfilePage onNavigate={navigate} />;
            default:
                return <HomePage onNavigate={navigate} />;
        }
    };
    
    const page = route[0] || 'home';
    const isDetailPage = page === 'anime';

    return (
        <div className="min-h-screen">
            <header className={`sticky top-0 z-50 flex items-center justify-between px-4 md:px-8 h-16 bg-slate-950/80 backdrop-blur-lg border-b border-slate-800`}>
                <div className="flex items-center gap-4">
                    {isDetailPage ? (
                        <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
                           <ChevronLeftIcon className="w-6 h-6"/>
                        </Button>
                    ) : (
                         <a href="#/home" className="text-xl font-bold text-blue-400">LinZe</a>
                    )}
                </div>
                <nav className="flex items-center gap-4">
                     <Button variant="ghost" size="icon" onClick={() => navigate('/search')}>
                        <SearchIcon className="w-5 h-5"/>
                    </Button>
                    {loading ? (
                        <div className="w-10 h-10 bg-slate-700 rounded-full animate-pulse"></div>
                    ) : user ? (
                        <div className="group relative">
                             <img src={user.avatar.large} alt={user.name} onClick={() => navigate('/profile')} className="w-10 h-10 rounded-full cursor-pointer"/>
                             <div className="absolute top-full right-0 mt-2 w-48 bg-slate-900 border border-slate-800 rounded-md shadow-lg opacity-0 group-hover:opacity-100 invisible group-hover:visible transition-opacity">
                                <a href="#/profile" className="block px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">Profile</a>
                                <button onClick={logout} className="block w-full text-left px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">Logout</button>
                             </div>
                        </div>
                    ) : (
                        <Button onClick={login} variant="secondary" size="sm">
                            <UserIcon className="w-5 h-5 mr-2"/>
                            Login
                        </Button>
                    )}
                </nav>
            </header>

            <main className="py-6">
                {renderContent()}
            </main>
        </div>
    );
}
