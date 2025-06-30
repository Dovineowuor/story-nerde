
import React from 'react';
import { PlayerChoice } from '../types';

interface ChoiceButtonsProps {
  choices: PlayerChoice[];
  onChoiceSelect: (choice: PlayerChoice) => void;
  disabled?: boolean;
}

const ChoiceButtons: React.FC<ChoiceButtonsProps> = ({ choices, onChoiceSelect, disabled = false }) => {
  if (!choices || choices.length === 0) {
    return null;
  }

  return (
    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
      {choices.map((choice) => (
        <button
          key={choice.id}
          onClick={() => onChoiceSelect(choice)}
          disabled={disabled}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 text-white font-semibold py-3 px-5 rounded-lg shadow-md transition-all duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-opacity-75 transform hover:scale-105 disabled:transform-none"
        >
          {choice.text}
        </button>
      ))}
    </div>
  );
};

export default ChoiceButtons;
