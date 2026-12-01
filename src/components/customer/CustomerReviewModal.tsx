import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  X,
  Star,
  CheckCircle,
  MessageSquare,
  PenLine,
  RefreshCw,
  Utensils,
  ShieldCheck,
  ExternalLink,
  Check,
} from 'lucide-react';

interface CustomerReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomerReviewModal: React.FC<CustomerReviewModalProps> = ({ isOpen, onClose }) => {
  const { currentTable, getCustomerActiveOrder, submitReview, customerSession, orders } =
    useRestaurant();
  const activeOrder = getCustomerActiveOrder();

  const recentOrder =
    activeOrder ||
    orders.find(
      o =>
        o.tableNumber === currentTable ||
        (customerSession && o.customerPhone === customerSession.phone)
    );

  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([
    'Delicious Food',
    'Attentive Service',
  ]);
  const [submitted, setSubmitted] = useState(false);
  const [copiedGoogle, setCopiedGoogle] = useState(false);

  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [aiMode, setAiMode] = useState<'generate' | 'enhance'>('generate');
  const [aiStyle, setAiStyle] = useState<'warm' | 'foodie' | 'crisp' | 'family'>('warm');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiGeneratedPreview, setAiGeneratedPreview] = useState<string | null>(null);

  if (!isOpen) return null;

  const quickTags = [
    'Delicious Food',
    'Attentive Service',
    'Balanced Spices',
    'Fresh & Hot',
    'Clean & Welcoming',
    'Great Hospitality',
  ];

  const orderedDishesList = recentOrder ? recentOrder.items.map(i => i.name) : ['Paneer Tikka', 'Dal Tadka'];

  const handleToggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handlePostToGoogleMaps = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedGoogle(true);
    setTimeout(() => setCopiedGoogle(false), 4000);
    window.open('https://search.google.com/local/writereview?placeid=ChIJrTLr-GyuEmsRBfy61i59si0', '_blank');
  };

  const handleGenerateAiReview = async (mode: 'generate' | 'enhance') => {
    setIsGeneratingAi(true);
    setAiGeneratedPreview(null);
    try {
      const res = await fetch('/api/ai/review-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          roughNotes: comment,
          orderedDishes: orderedDishesList,
          rating,
          style: aiStyle,
          guestName: customerSession?.name || 'Guest',
        }),
      });
      const data = await res.json();
      if (data.reviewText) {
        setAiGeneratedPreview(data.reviewText);
      }
    } catch (err) {
      console.error(err);
      setAiGeneratedPreview(
        `We ordered ${orderedDishesList.join(' & ')} at Table ${currentTable}, and every dish was freshly cooked with great depth of flavor. Our server checked in promptly—would happily come back.`
      );
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleApplyAiReview = () => {
    if (aiGeneratedPreview) {
      setComment(aiGeneratedPreview);
      setAiGeneratedPreview(null);
      setShowAiAssistant(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrderId = recentOrder ? recentOrder.id : `R104${currentTable}`;
    const finalComment = [comment.trim(), selectedTags.length > 0 ? selectedTags.join(', ') : '']
      .filter(Boolean)
      .join(' | ');

    submitReview(targetOrderId, rating, finalComment);
    setSubmitted(true);
  };

  const ratingLabels: Record<number, string> = {
    5: 'Outstanding',
    4: 'Very Good',
    3: 'Good',
    2: 'Fair',
    1: 'Needs Improvement',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-lg bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl border border-[#E7E0D6] shadow-xl overflow-hidden max-h-[94vh] flex flex-col">
        <div className="w-10 h-1 bg-stone-400/50 rounded-full mx-auto mt-2 sm:hidden shrink-0" />

        {/* Header */}
        <div className="p-5 bg-stone-900 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-amber-300 uppercase bg-stone-800 px-2 py-0.5 rounded">
                Table {currentTable}
              </span>
              {recentOrder && (
                <span className="text-[11px] font-mono text-stone-400">Order #{recentOrder.id}</span>
              )}
            </div>
            <h3 className="font-display text-2xl tracking-tight mt-1">Share Your Dining Feedback</h3>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center space-y-4 bg-white">
            <div className="w-14 h-14 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-7 h-7" />
            </div>
            <div>
              <h4 className="font-display text-2xl text-stone-900">Thank you for your feedback</h4>
              <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed mt-1">
                Your note for Table {currentTable} is saved. You can also copy it directly to Google Maps.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handlePostToGoogleMaps(comment)}
                className="w-full sm:w-auto px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                {copiedGoogle ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>Copied & Opening Maps</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-4 h-4 text-amber-400" />
                    <span>Post to Google Maps</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs rounded-xl transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 bg-white">
            {/* 1. Star Rating */}
            <div className="text-center bg-[#FAF7F2] rounded-xl border border-[#E7E0D6] p-4">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block mb-2">
                Rate Your Experience
              </span>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map(star => {
                  const filled = (hoverRating || rating) >= star;
                  return (
                    <button
                      type="button"
                      key={star}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="p-1 transition-transform hover:scale-110 focus:outline-none"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          filled
                            ? 'text-amber-600 fill-amber-600'
                            : 'text-stone-300 fill-stone-100'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-bold text-stone-800 mt-1.5 block">
                {rating} / 5 · {ratingLabels[rating]}
              </span>
            </div>

            {/* 2. Quick Tags */}
            <div>
              <span className="text-xs font-semibold text-stone-700 block mb-2">
                Highlights from your meal
              </span>
              <div className="flex flex-wrap gap-1.5">
                {quickTags.map(tag => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => handleToggleTag(tag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                        isSelected
                          ? 'bg-amber-800 text-white border-amber-800'
                          : 'bg-[#FAF7F2] text-stone-700 border-[#E2D9C9] hover:border-stone-400'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Optional Writing Helper */}
            <div className="bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#EBE3D5] text-amber-900 flex items-center justify-center shrink-0">
                    <PenLine className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-stone-900">Need help phrasing?</h5>
                    <p className="text-[11px] text-stone-500">
                      Optionally draft or polish notes from the dishes you ordered.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAiAssistant(s => !s)}
                  className="px-2.5 py-1.5 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg text-xs font-semibold text-stone-800 transition-colors shrink-0"
                >
                  {showAiAssistant ? 'Hide' : 'Draft Help'}
                </button>
              </div>

              {showAiAssistant && (
                <div className="pt-3 border-t border-[#E2D9C9] space-y-3 animate-fade-in">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAiMode('generate')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                        aiMode === 'generate'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      Draft from Dishes
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiMode('enhance')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                        aiMode === 'enhance'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      Polish My Notes
                    </button>
                  </div>

                  <div className="text-[11px] text-stone-600 flex items-center gap-1.5 bg-white p-2 rounded-lg border border-[#E7E0D6]">
                    <Utensils className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                    <span className="truncate">
                      Dishes: <strong>{orderedDishesList.slice(0, 3).join(', ')}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1">
                    <span className="text-[10px] uppercase font-bold text-stone-500 mr-1 shrink-0">
                      Tone:
                    </span>
                    {(
                      [
                        { id: 'warm', label: 'Warm' },
                        { id: 'foodie', label: 'Detailed' },
                        { id: 'crisp', label: 'Concise' },
                        { id: 'family', label: 'Family' },
                      ] as const
                    ).map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setAiStyle(st.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors shrink-0 ${
                          aiStyle === st.id
                            ? 'bg-amber-800 text-white'
                            : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleGenerateAiReview(aiMode)}
                    disabled={isGeneratingAi}
                    className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <span>
                      {isGeneratingAi
                        ? 'Drafting...'
                        : aiMode === 'generate'
                        ? 'Create Draft Suggestion'
                        : 'Polish Existing Notes'}
                    </span>
                  </button>

                  {aiGeneratedPreview && (
                    <div className="bg-white p-3 rounded-xl border border-[#E2D9C9] space-y-2.5 animate-fade-in">
                      <div className="flex items-center justify-between text-[11px] text-stone-700 font-bold">
                        <span>Suggested Draft</span>
                        <span className="text-[10px] font-normal text-stone-400">Edit freely before posting</span>
                      </div>
                      <p className="text-xs text-stone-800 bg-[#FAF7F2] p-2.5 rounded-lg border border-[#E7E0D6] leading-relaxed">
                        "{aiGeneratedPreview}"
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleApplyAiReview}
                          className="flex-1 py-1.5 bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Use Draft</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateAiReview(aiMode)}
                          className="py-1.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. Review Textarea */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-stone-700">
                  Your Review
                </label>
                {comment && (
                  <span className="text-[11px] text-stone-400 font-mono">
                    {comment.length} chars
                  </span>
                )}
              </div>
              <textarea
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Share what stood out from your meal..."
                rows={4}
                className="w-full p-3 bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl text-xs sm:text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-amber-700 transition-colors leading-relaxed"
                required
              />
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>You can edit your review anytime before publishing.</span>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-4 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-amber-400" />
              <span>Publish Review</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
