import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuestions } from '../hooks/useQuestions';
import { useProgress } from '../hooks/useProgress';
import { safeDecode } from '../safeDecode';
import { getSeenIds, markSeen, pickQuizQuestions, topicKey } from '../quizSelection';
import { isSubject } from '../data/bank';
import { RENAMED_TOPICS } from '../data/topics';
import type { Question } from '../types';

export default function QuizPage() {
  const { subject, level, topic } = useParams<{ subject: string; level: string; topic: string }>();
  const { status, getByTopic } = useQuestions(isSubject(subject) ? subject : undefined);
  const decodedTopic = safeDecode(topic);

  if (status === 'loading') {
    return <p className="text-center py-20 text-slate-500">Loading questions...</p>;
  }
  if (status === 'error') {
    return <p className="text-center py-20 text-slate-500">The questions could not be loaded. Check your connection and reload the page.</p>;
  }
  // An old link (from progress or history) may use a topic name that was folded into another topic.
  const renamed = RENAMED_TOPICS[`${subject}/${level}/${decodedTopic}`];
  const quizTopic = renamed ?? decodedTopic;
  const pool = subject && level && topic ? getByTopic(subject, level, quizTopic) : [];
  // The key remounts the session for a different topic, which picks a new set of questions.
  return <QuizSession key={`${subject}|${level}|${quizTopic}`} subject={subject ?? ''} level={level ?? ''} topic={quizTopic} pool={pool} />;
}

function QuizSession({ subject, level, topic, pool }: { subject: string; level: string; topic: string; pool: Question[] }) {
  const navigate = useNavigate();
  const { saveAttempt } = useProgress();
  const key = topicKey(subject, level, topic);

  // Picked once when the session mounts (15 questions, unseen ones first), so later changes to the
  // question bank can't change a quiz in progress. "Try Again" remounts the page and picks again.
  const [quizQuestions] = useState<Question[]>(() => pickQuizQuestions(pool, getSeenIds(key)));

  // Remember what was shown, so the next session picks different questions. Done in an effect, not while
  // picking, so it happens once per shown quiz. Recording the same ids twice is harmless.
  useEffect(() => {
    if (quizQuestions.length > 0) markSeen(key, quizQuestions.map(q => q.id));
  }, [key, quizQuestions]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);

  if (!quizQuestions.length) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-500 text-lg">No questions found for this topic.</p>
        <button onClick={() => navigate('/')} className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg">
          Go Home
        </button>
      </div>
    );
  }

  const q = quizQuestions[current];
  const isAnswered = selected !== null;
  const isCorrect = selected === q.correctIndex;

  function handleSelect(idx: number) {
    if (selected !== null) return;
    setSelected(idx);
  }

  function handleNext() {
    const newAnswers = [...answers, selected!];
    if (current + 1 < quizQuestions.length) {
      setAnswers(newAnswers);
      setCurrent(current + 1);
      setSelected(null);
    } else {
      // finish
      const score = newAnswers.filter((a, i) => a === quizQuestions[i].correctIndex).length;
      const gradeRange = quizQuestions[0].gradeRange;
      const attempt = saveAttempt({
        subject,
        level,
        gradeRange,
        topic,
        score,
        total: quizQuestions.length,
        answers: newAnswers,
        questions: quizQuestions,
      });
      navigate(`/results/${attempt.id}`);
    }
  }

  const progress = ((current) / quizQuestions.length) * 100;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-slate-500">
            Question {current + 1} of {quizQuestions.length}
          </span>
          <span className="text-sm font-medium text-indigo-600">
            {topic} - {level}
          </span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-2">
          <div
            className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-4">
        <h2 className="text-xl font-semibold text-slate-800 leading-snug mb-6">{q.question}</h2>

        <div className="flex flex-col gap-3">
          {q.options.map((opt, idx) => {
            let style = 'border-slate-200 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer';
            if (isAnswered) {
              if (idx === q.correctIndex) {
                style = 'border-green-500 bg-green-50 cursor-default';
              } else if (idx === selected) {
                style = 'border-red-400 bg-red-50 cursor-default';
              } else {
                style = 'border-slate-200 bg-slate-50 opacity-50 cursor-default';
              }
            }
            return (
              <button
                key={idx}
                onClick={() => handleSelect(idx)}
                className={`text-left px-4 py-3 rounded-xl border-2 transition-all font-medium text-slate-700 ${style}`}
              >
                <span className="mr-2 text-slate-400 font-bold">{String.fromCharCode(65 + idx)}.</span>
                {opt}
                {isAnswered && idx === q.correctIndex && (
                  <span className="ml-2 text-sm text-green-700 font-semibold">Correct answer</span>
                )}
                {isAnswered && idx === selected && idx !== q.correctIndex && (
                  <span className="ml-2 text-sm text-red-600 font-semibold">Your answer</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Explanation */}
        {isAnswered && (
          <div className={`mt-5 p-4 rounded-xl text-sm leading-relaxed ${isCorrect ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-amber-50 border border-amber-200 text-amber-800'}`}>
            <span className="font-semibold">{isCorrect ? 'Correct! ' : 'Not quite. '}</span>
            {q.explanation}
          </div>
        )}
      </div>

      {isAnswered && (
        <button
          onClick={handleNext}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors"
        >
          {current + 1 < quizQuestions.length ? 'Next Question' : 'See Results'}
        </button>
      )}
    </div>
  );
}
