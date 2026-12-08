/**
 * @jest-environment jsdom
 */
import MockAdapter from 'axios-mock-adapter';
import { messages } from '../../__data__/inAppMessages';
import { baseAxiosRequest } from '../../request';
import { srSpeak } from '../../utils/srSpeak';
import { CloseButtonPosition, DisplayPosition } from '../types';
import {
  addButtonAttrsToAnchorTag,
  filterHiddenInAppMessages,
  filterOnlyReadAndNeverTriggerMessages,
  generateCloseButton,
  generateWidth,
  getHostnameFromUrl,
  paintIFrame,
  paintOverlay,
  preloadImages,
  setCloseButtonPosition,
  sortInAppMessages,
  trackMessagesDelivered
} from '../utils';
import { setTypeOfAuthForTestingOnly } from '../../testing';

jest.mock('../../utils/srSpeak', () => ({
  srSpeak: jest.fn()
}));

const mockRequest = new MockAdapter(baseAxiosRequest);

const mockMarkup = `
  <div>
    <p>Hello</p>
  </div
`;

describe('Utils', () => {
  beforeEach(() => {
    setTypeOfAuthForTestingOnly('email');
  });
  describe('filterHiddenInAppMessages', () => {
    it('should filter out read messages', () => {
      expect(filterHiddenInAppMessages()).toEqual([]);
      expect(filterHiddenInAppMessages(messages).every((e) => !e?.read)).toBe(
        true
      );
      expect(
        filterHiddenInAppMessages([
          {
            ...messages[0],
            read: true
          },
          {
            ...messages[1],
            read: true
          }
        ]).length
      ).toBe(0);
      expect(
        filterHiddenInAppMessages([
          {
            ...messages[0],
            trigger: { type: 'good' },
            read: undefined
          },
          {
            ...messages[1],
            trigger: { type: 'good' },
            read: undefined
          }
        ]).length
      ).toBe(2);
    });

    it('should filter out trigger type "never" messages', () => {
      expect(
        filterHiddenInAppMessages(messages).every((e) => !e?.trigger?.type)
      ).not.toBe('never');
      expect(
        filterHiddenInAppMessages([
          {
            ...messages[0],
            trigger: { type: 'never' }
          },
          {
            ...messages[1],
            trigger: { type: 'never' }
          }
        ]).length
      ).toBe(0);
      expect(
        filterHiddenInAppMessages([
          {
            ...messages[0],
            trigger: undefined
          },
          {
            ...messages[1],
            trigger: undefined
          }
        ]).length
      ).toBe(2);
    });

    it('should filter out messages with no HTML body', () => {
      expect(
        filterHiddenInAppMessages(messages).every((e) => !!e?.content?.html)
      ).toBe(true);
      expect(
        filterHiddenInAppMessages([
          {
            ...messages[0],
            content: { ...messages[0].content, html: '' }
          },
          {
            ...messages[1],
            content: { ...messages[0].content, html: '<p>' }
          }
        ]).length
      ).toBe(1);
      expect(
        filterHiddenInAppMessages([
          {
            ...messages[0],
            content: undefined
          },
          {
            ...messages[1],
            content: undefined
          }
        ]).length
      ).toBe(0);
    });
  });

  describe('filterOnlyReadAndNeverTriggerMessages', () => {
    it('should filter out read messages', () => {
      expect(filterOnlyReadAndNeverTriggerMessages()).toEqual([]);
      expect(
        filterOnlyReadAndNeverTriggerMessages(messages).every((e) => !e?.read)
      ).toBe(true);
      expect(
        filterOnlyReadAndNeverTriggerMessages([
          {
            ...messages[0],
            read: true
          },
          {
            ...messages[1],
            read: true
          }
        ]).length
      ).toBe(0);
      expect(
        filterOnlyReadAndNeverTriggerMessages([
          {
            ...messages[0],
            trigger: { type: 'good' },
            read: undefined
          },
          {
            ...messages[1],
            trigger: { type: 'good' },
            read: undefined
          }
        ]).length
      ).toBe(2);
    });

    it('should filter out trigger type "never" messages', () => {
      expect(
        filterOnlyReadAndNeverTriggerMessages(messages).every(
          (e) => !e?.trigger?.type
        )
      ).not.toBe('never');
      expect(
        filterOnlyReadAndNeverTriggerMessages([
          {
            ...messages[0],
            trigger: { type: 'never' }
          },
          {
            ...messages[1],
            trigger: { type: 'never' }
          }
        ]).length
      ).toBe(0);
      expect(
        filterOnlyReadAndNeverTriggerMessages([
          {
            ...messages[0],
            trigger: undefined
          },
          {
            ...messages[1],
            trigger: undefined
          }
        ]).length
      ).toBe(2);
    });

    it('should not filter out messages with no HTML body', () => {
      expect(
        filterOnlyReadAndNeverTriggerMessages([
          {
            ...messages[0],
            content: { ...messages[0].content, html: '' }
          },
          {
            ...messages[1],
            content: { ...messages[0].content, html: '<p>' }
          }
        ]).length
      ).toBe(2);
      expect(
        filterOnlyReadAndNeverTriggerMessages([
          {
            ...messages[0],
            content: undefined
          },
          {
            ...messages[1],
            content: undefined
          }
        ]).length
      ).toBe(2);
    });
  });

  describe('Sorting', () => {
    it('should sort messages by priority level, lesser ones first', () => {
      expect(sortInAppMessages()).toEqual([]);
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: undefined,
            createdAt: 1
          },
          {
            ...messages[1],
            priorityLevel: undefined,
            createdAt: 1
          }
        ])
      ).toEqual([
        {
          ...messages[0],
          priorityLevel: undefined,
          createdAt: 1
        },
        {
          ...messages[1],
          priorityLevel: undefined,
          createdAt: 1
        }
      ]);
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 1,
            createdAt: 1
          },
          {
            ...messages[1],
            priorityLevel: 3,
            createdAt: 1
          },
          {
            ...messages[2],
            priorityLevel: 2,
            createdAt: 1
          }
        ])
      ).toEqual([
        {
          ...messages[0],
          priorityLevel: 1,
          createdAt: 1
        },
        {
          ...messages[2],
          priorityLevel: 2,
          createdAt: 1
        },
        {
          ...messages[1],
          priorityLevel: 3,
          createdAt: 1
        }
      ]);
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 5,
            createdAt: 1
          },
          {
            ...messages[1],
            priorityLevel: 2,
            createdAt: 1
          },
          {
            ...messages[2],
            priorityLevel: 1,
            createdAt: 1
          }
        ])
      ).toEqual([
        {
          ...messages[2],
          priorityLevel: 1,
          createdAt: 1
        },
        {
          ...messages[1],
          priorityLevel: 2,
          createdAt: 1
        },
        {
          ...messages[0],
          priorityLevel: 5,
          createdAt: 1
        }
      ]);
    });

    it('should sort messages by createdAt value, lower ones first', () => {
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 1,
            createdAt: undefined
          },
          {
            ...messages[1],
            priorityLevel: 1,
            createdAt: undefined
          }
        ])
      ).toEqual([
        {
          ...messages[0],
          priorityLevel: 1,
          createdAt: undefined
        },
        {
          ...messages[1],
          priorityLevel: 1,
          createdAt: undefined
        }
      ]);
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 1,
            createdAt: 5
          },
          {
            ...messages[1],
            priorityLevel: 1,
            createdAt: 1
          },
          {
            ...messages[2],
            priorityLevel: 1,
            createdAt: 10
          }
        ])
      ).toEqual([
        {
          ...messages[1],
          priorityLevel: 1,
          createdAt: 1
        },
        {
          ...messages[0],
          priorityLevel: 1,
          createdAt: 5
        },
        {
          ...messages[2],
          priorityLevel: 1,
          createdAt: 10
        }
      ]);
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 1,
            createdAt: 1
          },
          {
            ...messages[1],
            priorityLevel: 1,
            createdAt: 5
          },
          {
            ...messages[2],
            priorityLevel: 1,
            createdAt: 10
          }
        ])
      ).toEqual([
        {
          ...messages[0],
          priorityLevel: 1,
          createdAt: 1
        },
        {
          ...messages[1],
          priorityLevel: 1,
          createdAt: 5
        },
        {
          ...messages[2],
          priorityLevel: 1,
          createdAt: 10
        }
      ]);
    });

    it('should sort the messages by createdAt first then priority level', () => {
      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 100,
            createdAt: 5
          },
          {
            ...messages[1],
            priorityLevel: 300,
            createdAt: 1
          },
          {
            ...messages[2],
            priorityLevel: 300,
            createdAt: 10
          }
        ])
      ).toEqual([
        {
          ...messages[0],
          priorityLevel: 100,
          createdAt: 5
        },
        {
          ...messages[1],
          priorityLevel: 300,
          createdAt: 1
        },
        {
          ...messages[2],
          priorityLevel: 300,
          createdAt: 10
        }
      ]);

      expect(
        sortInAppMessages([
          {
            ...messages[0],
            priorityLevel: 700,
            createdAt: 23
          },
          {
            ...messages[1],
            priorityLevel: 500,
            createdAt: 55
          },
          {
            ...messages[2],
            priorityLevel: 100,
            createdAt: 100
          }
        ])
      ).toEqual([
        {
          ...messages[2],
          priorityLevel: 100,
          createdAt: 100
        },
        {
          ...messages[1],
          priorityLevel: 500,
          createdAt: 55
        },
        {
          ...messages[0],
          priorityLevel: 700,
          createdAt: 23
        }
      ]);
    });
  });

  describe('Breakpoint Logic', () => {
    it('should generate small breakpoint widths', () => {
      expect(
        generateWidth(
          {
            smMatches: true,
            mdMatches: false,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.Full
        )
      ).toBe('100%');
      expect(
        generateWidth(
          {
            smMatches: true,
            mdMatches: false,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.TopRight
        )
      ).toBe('100%');
      expect(
        generateWidth(
          {
            smMatches: true,
            mdMatches: false,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.BottomRight
        )
      ).toBe('100%');
      expect(
        generateWidth(
          {
            smMatches: true,
            mdMatches: false,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.Center
        )
      ).toBe('100%');
    });

    it('should generate medium breakpoint widths', () => {
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: true,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.Full
        )
      ).toBe('50%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: true,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.TopRight
        )
      ).toBe('45%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: true,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.BottomRight
        )
      ).toBe('45%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: true,
            lgMatches: false,
            xlMatches: false
          },
          DisplayPosition.Center
        )
      ).toBe('50%');
    });

    it('should generate large breakpoint widths', () => {
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: true,
            xlMatches: false
          },
          DisplayPosition.Full
        )
      ).toBe('50%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: true,
            xlMatches: false
          },
          DisplayPosition.TopRight
        )
      ).toBe('33%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: true,
            xlMatches: false
          },
          DisplayPosition.BottomRight
        )
      ).toBe('33%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: true,
            xlMatches: false
          },
          DisplayPosition.Center
        )
      ).toBe('50%');
    });

    it('should generate XL breakpoint widths', () => {
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: false,
            xlMatches: true
          },
          DisplayPosition.Full
        )
      ).toBe('50%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: false,
            xlMatches: true
          },
          DisplayPosition.TopRight
        )
      ).toBe('25%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: false,
            xlMatches: true
          },
          DisplayPosition.BottomRight
        )
      ).toBe('25%');
      expect(
        generateWidth(
          {
            smMatches: false,
            mdMatches: false,
            lgMatches: false,
            xlMatches: true
          },
          DisplayPosition.Center
        )
      ).toBe('50%');
    });
  });

  describe('track in app delivery', () => {
    it('should call trackInAppDelivery X times for X messages', async () => {
      mockRequest.onPost('/events/trackInAppDelivery').reply(200, {});
      await trackMessagesDelivered(
        [{ messageId: '123' }, { messageId: '234' }],
        'my-lil-website'
      );
      expect(mockRequest.history.post.length).toBe(2);
    });

    it('should not reject if 400 responses happen', async () => {
      mockRequest.onPost('/events/trackInAppDelivery').reply(400, {});

      const response = await trackMessagesDelivered(
        [{ messageId: '123' }, { messageId: '234' }],
        'my-lil-website'
      );
      expect((response as any).response.status).toBe(400);
    });
  });

  describe('DOM Manipulation', () => {
    beforeAll(() => {
      jest.useFakeTimers();
    });
    beforeEach(() => {
      jest.clearAllTimers();
      jest.clearAllMocks();
      jest.resetAllMocks();
    });

    describe('painting the iframe', () => {
      const defaultStyles = {
        position: 'fixed',
        left: '0%',
        right: '0%',
        top: '0%',
        bottom: '0%',
        zIndex: '9999',
        width: '100%',
        maxHeight: '95vh',
        maxWidth: '100%'
      };

      const checkStyles = (
        styles: CSSStyleDeclaration,
        overrides?: Partial<typeof defaultStyles> & { height?: string }
      ) => {
        Object.entries(defaultStyles).forEach(([key, value]) => {
          const styleValue = styles[key as keyof typeof styles];
          expect(styleValue).toBe(
            overrides && key in overrides
              ? overrides[key as keyof typeof overrides]
              : value
          );
        });
      };

      it('should paint the iframe in the center of the screen', async () => {
        const iframe = await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.Center,
          srMessage: 'hi'
        });
        jest.advanceTimersByTime(2000);

        /* speed up time to past the setTimeout */
        const styles = getComputedStyle(iframe);
        checkStyles(styles);
      });

      it('should paint the iframe with custom maxWidth', async () => {
        const { Center, TopRight, BottomRight } = DisplayPosition;
        [Center, TopRight, BottomRight].forEach(async (position) => {
          const iframe = await paintIFrame({
            html: mockMarkup,
            position,
            maxWidth: '350px'
          });
          jest.advanceTimersByTime(2000);
          const styles = getComputedStyle(iframe);
          expect(styles.maxWidth).toBe('350px');
        });
      });

      it('should paint the iframe in the top-right of the screen', async () => {
        const iframe = await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.TopRight,
          srMessage: 'hi'
        });
        jest.advanceTimersByTime(2000);

        /* speed up time to past the setTimeout */
        const styles = getComputedStyle(iframe);
        checkStyles(styles, { left: '', bottom: '' });
      });

      it('should paint the iframe in the bottom-right of the screen', async () => {
        const iframe = await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.BottomRight,
          srMessage: 'hi'
        });
        jest.advanceTimersByTime(2000);

        /* speed up time to past the setTimeout */
        const styles = getComputedStyle(iframe);
        checkStyles(styles, { left: '', top: '' });
      });

      it('should paint the iframe full-screen', async () => {
        const iframe = await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.Full
        });
        jest.advanceTimersByTime(2000);

        /* speed up time to past the setTimeout */
        const styles = getComputedStyle(iframe);
        checkStyles(styles, {
          right: '',
          bottom: '',
          height: '100%',
          maxHeight: ''
        });
      });

      it('should paint TopRight iframes with custom offsets', async () => {
        const iframe = await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.TopRight,
          topOffset: '10px',
          bottomOffset: '10px',
          rightOffset: '10px'
        });
        jest.advanceTimersByTime(2000);

        /* speed up time to past the setTimeout */
        const styles = getComputedStyle(iframe);
        checkStyles(styles, {
          left: '',
          right: '10px',
          bottom: '',
          top: '10px'
        });
      });

      it('should paint BottomRight iframes with custom offsets', async () => {
        const iframe = await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.BottomRight,
          topOffset: '10px',
          bottomOffset: '10px',
          rightOffset: '10px'
        });
        jest.advanceTimersByTime(2000);

        /* speed up time to past the setTimeout */
        const styles = getComputedStyle(iframe);
        checkStyles(styles, {
          left: '',
          right: '10px',
          bottom: '10px',
          top: ''
        });
      });

      it('should call srSpeak if screen reader text passed', async () => {
        await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.Center,
          srMessage: 'hi'
        });

        expect((srSpeak as any).mock.calls.length).toBe(1);
      });

      it('should not call srSpeak if no screen reader text passed', async () => {
        await paintIFrame({
          html: mockMarkup,
          position: DisplayPosition.Center
        });

        expect((srSpeak as any).mock.calls.length).toBe(0);
      });
    });

    it('should add button attrs to element', () => {
      const el = document.createElement('div');
      addButtonAttrsToAnchorTag(el, 'hello');

      expect(el.getAttribute('aria-label')).toBe('hello');
      expect(el.getAttribute('role')).toBe('button');
      // eslint-disable-next-line no-script-url
      expect(el.getAttribute('href')).toBe('javascript:undefined');
    });

    it('should paint an overlay', () => {
      const overlay = paintOverlay('#222', 0.8);

      expect(overlay.tagName).toBe('DIV');
    });
  });

  describe('preloading images', () => {
    it('should instantly callback with no images provided', () => {
      const mockFn = jest.fn();

      preloadImages([], mockFn);

      expect(mockFn.mock.calls.length).toBe(1);
    });

    describe('image loading and error callbacks', () => {
      let mockOnLoad: any;
      let mockOnError: any;
      beforeAll(() => {
        Object.defineProperty(global.Image.prototype, 'onload', {
          get() {
            return this._onload;
          },
          set(onload: any) {
            mockOnLoad = onload;
            this._onload = onload;
          }
        });

        Object.defineProperty(global.Image.prototype, 'onerror', {
          get() {
            return this.onerror;
          },
          set(onerror: any) {
            mockOnError = onerror;
            this._onerror = onerror;
          }
        });
      });

      it('should not invoke callback if not all images are finished loading', () => {
        const mockCallback = jest.fn();
        preloadImages(
          ['htts://something.com/image.png', 'htts://something.com/image.jpg'],
          mockCallback
        );

        mockOnLoad();

        expect(mockCallback.mock.calls.length).toBe(0);
      });

      it('should not invoke callback if only some error', () => {
        const mockCallback = jest.fn();
        preloadImages(
          ['htts://something.com/image.png', 'htts://something.com/image.jpg'],
          mockCallback
        );

        mockOnError();

        expect(mockCallback.mock.calls.length).toBe(0);
      });

      it('should invoke callback if all images load', () => {
        const mockCallback = jest.fn();
        preloadImages(
          ['htts://something.com/image.png', 'htts://something.com/image.jpg'],
          mockCallback
        );

        mockOnLoad();
        mockOnLoad();

        expect(mockCallback.mock.calls.length).toBe(1);
      });

      it('should invoke callback if not all images error out', () => {
        const mockCallback = jest.fn();
        preloadImages(
          ['htts://something.com/image.png', 'htts://something.com/image.jpg'],
          mockCallback
        );

        mockOnError();
        mockOnError();

        expect(mockCallback.mock.calls.length).toBe(1);
      });

      it('should invoke callback if half error, half load', () => {
        const mockCallback = jest.fn();
        preloadImages(
          ['htts://something.com/image.png', 'htts://something.com/image.jpg'],
          mockCallback
        );

        mockOnError();
        mockOnLoad();

        expect(mockCallback.mock.calls.length).toBe(1);
      });
    });
  });

  describe('URL parsing', () => {
    it('should return the correct hostname', () => {
      expect(getHostnameFromUrl('https://hello.com/fdsafdsaf')).toBe(
        'hello.com'
      );
      expect(getHostnameFromUrl('https://hello.com#fdsafdsaf')).toBe(
        'hello.com'
      );
      expect(getHostnameFromUrl('https://hello.com?name=fdsafdsaf')).toBe(
        'hello.com'
      );
      expect(getHostnameFromUrl('https://hello.com/?name=fdsafdsaf')).toBe(
        'hello.com'
      );
      expect(getHostnameFromUrl('http://www.hello.com/?name=fdsafdsaf')).toBe(
        'www.hello.com'
      );
      expect(getHostnameFromUrl('http://localhost:8080/?name=fdsafdsaf')).toBe(
        'localhost:8080'
      );
      expect(getHostnameFromUrl('/about')).toBe(undefined);
    });
  });

  describe('Close Button', () => {
    it('should paint the close button with the correct properties', () => {
      const buttonId = 'some-test-id';
      const button = generateCloseButton(
        buttonId,
        document,
        CloseButtonPosition.TopLeft,
        'blue',
        20,
        undefined,
        '20px',
        '20px'
      );

      expect(button.id).toEqual(buttonId);
      expect(button.style.width).toBe('20px');
      expect(button.style.height).toBe('20px');
      expect(button.style.fontSize).toBe('20px');
      expect(button.style.color).toBe('blue');
      expect(button.style.position).toBe('absolute');
      expect(button.style.top).toBe('20px');
      expect(button.style.left).toBe('20px');
      expect(button.style.right).toBe('');
      expect(button.innerHTML).toBe('✕');

      const rightButton = generateCloseButton(
        buttonId,
        document,
        CloseButtonPosition.TopRight,
        'blue',
        20,
        './assets/something.svg',
        '20px',
        '20px'
      );

      expect(button.id).toEqual(buttonId);
      expect(rightButton.style.width).toBe('20px');
      expect(rightButton.style.height).toBe('20px');
      expect(rightButton.style.fontSize).toBe('20px');
      expect(rightButton.style.color).toBe('blue');
      expect(rightButton.style.position).toBe('absolute');
      expect(rightButton.style.top).toBe('20px');
      expect(rightButton.style.right).toBe('20px');
      expect(rightButton.style.left).toBe('');
      expect(rightButton.innerHTML).toBe('');
    });

    it('should pin the close button to the viewport next to the iframe', () => {
      const iframe = document.createElement('iframe');
      jest.spyOn(iframe, 'getBoundingClientRect').mockReturnValue({
        top: 100,
        left: 50,
        right: 450,
        bottom: 400,
        width: 400,
        height: 300
      } as DOMRect);

      const leftButton = generateCloseButton(
        'left-button',
        document,
        CloseButtonPosition.TopLeft,
        'blue',
        20
      );
      setCloseButtonPosition(iframe, leftButton, CloseButtonPosition.TopLeft);

      expect(leftButton.style.position).toBe('fixed');
      expect(leftButton.style.top).toBe('112px');
      expect(leftButton.style.left).toBe('66px');

      const rightButton = generateCloseButton(
        'right-button',
        document,
        CloseButtonPosition.TopRight,
        'blue',
        20
      );
      setCloseButtonPosition(
        iframe,
        rightButton,
        CloseButtonPosition.TopRight,
        '10px',
        '10px'
      );

      expect(rightButton.style.position).toBe('fixed');
      expect(rightButton.style.top).toBe('calc(100px + 10px)');
      expect(rightButton.style.left).toBe('calc(430px - 10px)');
      expect(rightButton.style.right).toBe('');
    });
  });
});
