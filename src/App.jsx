import './App.css'
import { useEffect, useState } from 'react';
import Collection from './components/Collection';
import Header from './components/Header';
import SearchBar from './components/SearchBar';
import StatusFilter from './components/StatusFilter';
import AddMediaForm from './components/AddMediaForm';
import LoginForm from './components/LoginForm';

function App() {

  const [items, setItems] = useState([])
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("title")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [addError, setAddError] = useState(null)
  const [delError, setDelError] = useState(null)
  const [statusError, setStatusError] = useState(null)
  const [titleError, setTitleError] = useState(null)
  const [token, setToken] = useState(localStorage.getItem("token"))

  useEffect(() => {
    setLoading(true);
    setError(null);
    if (!token) {
      return;
    }
    fetch('http://localhost:3000/media', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
      .then((res) => {
        if (!res.ok) throw new Error("Invalid server response");
        return res.json();
      })
      .then((res) => setItems(res))
      .catch((error) => { console.error(error); setError("Couldn't load your watchlist") })
      .finally(() => setLoading(false))
  }, [token])

  async function handleDelete(id) {
    try {
      const res = await fetch(`http://localhost:3000/media/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`
        },
        method: "DELETE"
      })
      if (!res.ok) { throw new Error("Couldn't delete at the moment") }
      const newItems = items.filter((item) => item.id !== id)
      setItems(newItems)
      setDelError(null)
    }
    catch {
      setDelError("Try again later")
    }
  }

  function handleSearch(e) {
    setQuery(e.target.value)
  }

  function handleFilter(status) {
    setStatusFilter(status)
  }

  async function handleAdd(media) {
    try {
      const res = await fetch("http://localhost:3000/media", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(media)
      })
      const saved = await res.json() // add a .catch() to counter the case when the res is not json
      if (!res.ok) {
        throw new Error(saved.error)
      }
      setItems([
        ...items, saved
      ])
      setAddError(null)
    } catch (error) {
      if (error instanceof TypeError) {
        setAddError("This title couldn't be added at this moment")
      } else {
        setAddError(error.message)
      }
    }
  }

  async function handleStatusChange(id, newStatus) {
    try {
      const res = await fetch(`http://localhost:3000/media/${id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      })
      const saved = await res.json()
      if (!res.ok) {
        throw new Error(saved.error)
      }
      const newItems = items.map((item) =>
        (item.id === id)
          ? saved
          : item
      )
      setItems(newItems)
      setStatusError(null)
    }
    catch (error) {
      if (error instanceof TypeError) {
        setStatusError("This status couldn't be changed at the moment")
      } else {
        setStatusError(error.message)
      }
    }
  }


  function handleSort(sort) {
    setSortBy(sort)
  }

  async function handleEdit(id, newTitle) {
    try {
      const res = await fetch(`http://localhost:3000/media/${id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle })
      })
      const saved = await res.json()
      if (!res.ok) {
        throw new Error(saved.error)
      }
      const newItems = items.map((item) =>
        (item.id === id)
          ? saved
          : item
      )
      setItems(newItems)
      setTitleError(null)
    }
    catch (error) {
      if (error instanceof TypeError) {
        setTitleError("The Title couldn't be changed at the moment")
      } else {
        setTitleError(error.message)
      }
    }
  }

  function onLogin(token) {
    setToken(token)
  }

  function onLogout() {
    localStorage.removeItem("token");
    setToken(null);
    setItems([])
  }

  const visibleItems = items.filter((item) => {
    const matchesQuery = item.title.toLowerCase().includes(query.toLowerCase())
    const matchesStatus = statusFilter === "all" || item.status === statusFilter
    return matchesQuery && matchesStatus
  });

  const sortedItems = [...visibleItems].sort((a, b) =>
    sortBy === "title"
      ? a.title.localeCompare(b.title)
      : b.id - a.id
  );

  const noMatches = items.length > 0 && visibleItems.length === 0;

  return (
    <>
      <main className='max-w-5xl mx-auto px-5'>
        <div className='relative flex items-center justify-center'>
          <Header />
          {token && (
            <button
              onClick={onLogout}
              className='absolute right-0'
            >
              Logout
            </button>)}
        </div>
        {token ? (
          <>

            <StatusFilter value={statusFilter} onChange={handleFilter} />
            <SearchBar value={query} onChange={handleSearch} onSort={handleSort} sort={sortBy} />
            <AddMediaForm onAdd={handleAdd} />
            {addError && <p>{addError}</p>}

            {loading
              ? <div>Loading...</div>
              : error
                ? <div>{error}</div>
                : <>
                  <Collection items={sortedItems} onDelete={handleDelete} noMatches={noMatches} onStatusChange={handleStatusChange} onEdit={handleEdit} />
                  {delError && <p>{delError}</p>}
                  {statusError && <p>{statusError}</p>}
                  {titleError && <p>{titleError}</p>}
                </>
            }
          </>
        )
          :
          <>
            {<LoginForm onLogin={onLogin} />}
          </>
        }

      </main>
    </>
  )
}

export default App
