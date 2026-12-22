/**
 * The knowledge base: the articles Arbora serves, a server search over them and
 * their tags. Each refusal is shown as its own state (OVERSTORY-API-R012.8).
 */
import { useEffect, useState } from 'react'
import { Book, Brain, FileText, RefreshCw, Search } from 'lucide-react'
import { BookmarkSearchPanel } from '@/components/knowledge/BookmarkSearchPanel'
import { ServedState } from '@/components/served/ServedState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { StatusMessage } from '@/components/ui/status-message'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RetrievalComparison } from '@/components/views/RetrievalComparison'
import { readKbArticles, type KbArticle, type KbArticles } from '@/lib/arbora-api/kb'
import type { ServedReply } from '@/lib/arbora-api/served'

function useArticles(query: string, revision: number): ServedReply<KbArticles> | null {
  const [reply, setReply] = useState<ServedReply<KbArticles> | null>(null)
  useEffect(() => {
    const request = new AbortController()
    void readKbArticles(query, request.signal)
      .then((next) => {
        if (!request.signal.aborted) setReply(next)
      })
      .catch(() => undefined)
    return () => {
      request.abort()
    }
  }, [query, revision])
  return reply
}

function ArticleCard({ article, onSelect }: { article: KbArticle; onSelect: (article: KbArticle) => void }) {
  return (
    <Card data-testid="article-card">
      <CardHeader>
        <div className="flex items-start gap-2">
          <FileText className="size-5 text-muted-foreground" />
          <div>
            <CardTitle className="text-base">
              <button
                type="button"
                className="text-left"
                onClick={() => {
                  onSelect(article)
                }}
              >
                {article.title || article.id}
              </button>
            </CardTitle>
            <CardDescription className="text-xs">{article.summary}</CardDescription>
          </div>
        </div>
      </CardHeader>
    </Card>
  )
}

function Articles({
  reply,
  onSelect,
}: {
  reply: ServedReply<KbArticles> | null
  onSelect: (article: KbArticle) => void
}) {
  if (reply === null) return <StatusMessage status="loading" />
  if (reply.kind !== 'ready') return <ServedState reply={reply} what="Knowledge-base articles" />
  if (reply.result.articles.length === 0) return <StatusMessage status="empty" label="No articles found" />
  return (
    <div className="space-y-2">
      {reply.result.truncated && <p className="text-sm text-muted-foreground">More articles match than are shown.</p>}
      {reply.result.articles.map((article) => (
        <ArticleCard key={article.id} article={article} onSelect={onSelect} />
      ))}
    </div>
  )
}

function Tags({ reply }: { reply: ServedReply<KbArticles> | null }) {
  if (reply === null) return <StatusMessage status="loading" />
  if (reply.kind !== 'ready') return <ServedState reply={reply} what="Knowledge-base articles" />
  const tags = Array.from(new Set(reply.result.articles.flatMap((article) => article.tags)))
  if (tags.length === 0) return <StatusMessage status="empty" label="No concepts found" />
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <Badge key={tag} variant="secondary">
          <Brain className="size-3" />
          {tag}
        </Badge>
      ))}
    </div>
  )
}

export default function KnowledgeBaseView() {
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState<KbArticle | null>(null)
  const reply = useArticles(query, revision)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Book className="size-6" />
            Knowledge Base
          </h1>
          <p className="text-muted-foreground text-sm">Read and search knowledge-base articles</p>
        </div>
        <Button
          variant="outline"
          aria-label="Reload"
          onClick={() => {
            setRevision(revision + 1)
          }}
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      <Tabs defaultValue="browse">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="browse">Browse</TabsTrigger>
          <TabsTrigger value="concepts">Concepts</TabsTrigger>
          <TabsTrigger value="bookmarks">Bookmarks</TabsTrigger>
          <TabsTrigger value="retrieval">Retrieval</TabsTrigger>
        </TabsList>
        <TabsContent value="browse" className="space-y-4">
          <form
            className="relative"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery(draft.trim())
            }}
          >
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              aria-label="Search knowledge bases"
              placeholder="Search knowledge bases..."
              className="pl-9"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
              }}
            />
          </form>
          <Articles reply={reply} onSelect={setSelected} />
        </TabsContent>
        <TabsContent value="concepts" className="space-y-4">
          <Tags reply={reply} />
        </TabsContent>
        <TabsContent value="bookmarks" className="space-y-4">
          <BookmarkSearchPanel query={null} />
        </TabsContent>
        <TabsContent value="retrieval" className="space-y-4">
          <RetrievalComparison evaluation={null} />
        </TabsContent>
      </Tabs>

      {selected && (
        <Dialog
          open
          onOpenChange={() => {
            setSelected(null)
          }}
        >
          <DialogContent className="max-w-2xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>{selected.title || selected.id}</DialogTitle>
            </DialogHeader>
            <ScrollArea className="h-full max-h-[60vh]">
              <div className="prose prose-sm dark:prose-invert p-4 whitespace-pre-wrap">{selected.body}</div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
